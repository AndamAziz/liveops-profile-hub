// Kurd Tik picture check worker (runs on this server only; nothing leaves it).
// Started by the node server (src/lib/media-check.server.ts) as a child process:
//   node nsfw-worker.mjs <model.onnx>
// Reads one JSON request per line on stdin:
//   {"id":1,"file":"/tmp/x.rgb","size":384,"n":6}
// where the file holds n frames of size×size RGB bytes (made by ffmpeg), and answers
//   {"id":1,"scores":[0.01,0.93,...]}   (the chance each frame is not safe for families)
// or {"id":1,"error":"..."}. It loads the model once and exits when stdin closes.
import { readFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import ort from "onnxruntime-node";

const modelPath = process.argv[2];
const threads = Math.max(1, Number(process.env.KT_NSFW_THREADS) || 2);
const session = await ort.InferenceSession.create(modelPath, {
  intraOpNumThreads: threads,
  interOpNumThreads: 1,
  graphOptimizationLevel: "all",
});
const input = session.inputNames[0];
const output = session.outputNames[0];
const send = (m) => process.stdout.write(JSON.stringify(m) + "\n");

function softmax(a, b) {
  const m = Math.max(a, b);
  const ea = Math.exp(a - m);
  const eb = Math.exp(b - m);
  return eb / (ea + eb);
}

async function run(req) {
  const size = Number(req.size);
  const n = Number(req.n);
  const raw = await readFile(req.file);
  const per = size * size * 3;
  if (!(size > 0) || !(n > 0) || raw.length < per * n) throw new Error("bad frames");
  const scores = [];
  // One frame at a time keeps memory small on this server.
  for (let f = 0; f < n; f++) {
    const data = new Float32Array(per);
    const plane = size * size;
    const base = f * per;
    for (let i = 0; i < plane; i++) {
      // ViT: (x/255 - 0.5) / 0.5, channels first.
      data[i] = raw[base + i * 3] / 127.5 - 1;
      data[plane + i] = raw[base + i * 3 + 1] / 127.5 - 1;
      data[plane * 2 + i] = raw[base + i * 3 + 2] / 127.5 - 1;
    }
    const out = await session.run({ [input]: new ort.Tensor("float32", data, [1, 3, size, size]) });
    const logits = out[output].data;
    scores.push(Math.round(softmax(Number(logits[0]), Number(logits[1])) * 1000) / 1000);
  }
  return scores;
}

send({ ready: true, size: Number(session.inputMetadata?.[0]?.shape?.[2]) || null });
const lines = createInterface({ input: process.stdin });
let chain = Promise.resolve();
lines.on("line", (line) => {
  chain = chain.then(async () => {
    let req;
    try {
      req = JSON.parse(line);
    } catch {
      return;
    }
    try {
      send({ id: req.id, scores: await run(req) });
    } catch (e) {
      send({ id: req.id, error: String(e?.message ?? e).slice(0, 200) });
    }
  });
});
lines.on("close", () => chain.then(() => process.exit(0)));
