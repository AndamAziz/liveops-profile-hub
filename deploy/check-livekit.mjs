// Checks the LiveKit settings in /etc/kurdtik.env against LiveKit itself, without printing secrets.
// Run on the VPS:
//   sudo bash -c 'set -a; . /etc/kurdtik.env; cd /var/www/kurdtik && node deploy/check-livekit.mjs'
import { SignJWT } from "jose";

const url = process.env.LIVEKIT_URL ?? "";
const key = process.env.LIVEKIT_API_KEY ?? "";
const secret = process.env.LIVEKIT_API_SECRET ?? "";

const shape = (v) => `${v.length} chars${/\s|["']/.test(v) ? " (contains spaces or quotes!)" : ""}`;
console.log("LIVEKIT_URL        ", url || "(missing)");
console.log("LIVEKIT_API_KEY    ", key ? `${key.slice(0, 3)}… ${shape(key)}` : "(missing)");
console.log("LIVEKIT_API_SECRET ", secret ? shape(secret) : "(missing)");
if (!url || !key || !secret) process.exit(1);
if (/[^\x21-\x7e]/.test(key + secret)) {
  console.log(
    "\nFAILED ❌  The key or secret contains hidden characters (e.g. •••• copied from the masked field).",
  );
  console.log("Create a new API key in LiveKit and copy the secret right when it is shown.");
  process.exit(1);
}

const token = await new SignJWT({ video: { roomList: true } })
  .setProtectedHeader({ alg: "HS256" })
  .setIssuer(key)
  .setIssuedAt()
  .setExpirationTime("1m")
  .sign(new TextEncoder().encode(secret));
const api = url.replace(/^wss:/, "https:").replace(/^ws:/, "http:").replace(/\/$/, "");
const res = await fetch(`${api}/twirp/livekit.RoomService/ListRooms`, {
  method: "POST",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  body: "{}",
});
const body = (await res.text()).slice(0, 200);
if (res.ok) {
  console.log(`\nOK ✅  LiveKit accepted the key and secret (HTTP ${res.status}).`);
  // A join check shows what people see when they open a LIVE (e.g. a plan's minute limit).
  const now = Math.floor(Date.now() / 1000);
  const join = await new SignJWT({
    video: { roomJoin: true, room: "kt-check", canSubscribe: true },
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(key)
    .setSubject(`check-${now}`)
    .setIssuedAt(now)
    .setNotBefore(now)
    .setExpirationTime("2m")
    .sign(new TextEncoder().encode(secret));
  const v = await fetch(`${api}/rtc/validate?access_token=${join}`);
  const why = (await v.text()).slice(0, 200);
  if (v.ok) console.log(`OK ✅  People can join a LIVE (HTTP ${v.status}).`);
  else {
    console.log(`FAILED ❌  Joining is refused: HTTP ${v.status}: ${why}`);
    process.exit(1);
  }
} else {
  console.log(`\nFAILED ❌  HTTP ${res.status}: ${body}`);
  console.log(
    "The API key and secret must be a pair from the same LiveKit project as LIVEKIT_URL.",
  );
  process.exit(1);
}
