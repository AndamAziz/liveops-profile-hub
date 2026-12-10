// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  createDecipheriv,
  createECDH,
  hkdfSync,
  randomBytes,
  verify,
  generateKeyPairSync,
} from "node:crypto";
import { encryptPayload, vapidHeader } from "@/lib/web-push";
import { pushMessage } from "@/lib/push-text";

/** Decrypts an aes128gcm push body the way a browser does (RFC 8291), with node's crypto. */
function decrypt(body: Buffer, ua: ReturnType<typeof createECDH>, auth: Buffer) {
  const salt = body.subarray(0, 16);
  const idlen = body[20]!;
  const asPublic = body.subarray(21, 21 + idlen);
  const cipher = body.subarray(21 + idlen);
  const secret = ua.computeSecret(asPublic);
  const info = Buffer.concat([Buffer.from("WebPush: info\0"), ua.getPublicKey(), asPublic]);
  const ikm = Buffer.from(hkdfSync("sha256", secret, auth, info, 32));
  const cek = Buffer.from(
    hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16),
  );
  const nonce = Buffer.from(
    hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12),
  );
  const d = createDecipheriv("aes-128-gcm", cek, nonce);
  d.setAuthTag(cipher.subarray(cipher.length - 16));
  const plain = Buffer.concat([d.update(cipher.subarray(0, cipher.length - 16)), d.final()]);
  expect(plain[plain.length - 1]).toBe(2);
  return plain.subarray(0, plain.length - 1).toString();
}

describe("web push", () => {
  it("encrypts a payload any browser can decrypt", async () => {
    const ua = createECDH("prime256v1");
    ua.generateKeys();
    const auth = randomBytes(16);
    const msg = JSON.stringify({ title: "سڵاو", body: "LIVE 🎉" });
    const body = await encryptPayload(
      { p256dh: ua.getPublicKey().toString("base64url"), auth: auth.toString("base64url") },
      new TextEncoder().encode(msg),
    );
    expect(decrypt(Buffer.from(body), ua, auth)).toBe(msg);
  });

  it("signs a VAPID token for the push service origin", async () => {
    const pair = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    const j = pair.privateKey.export({ format: "jwk" });
    const pub = Buffer.concat([
      Buffer.from([4]),
      Buffer.from(j.x!, "base64url"),
      Buffer.from(j.y!, "base64url"),
    ]).toString("base64url");
    const h = await vapidHeader("https://web.push.apple.com/QW1", {
      publicKey: pub,
      privateKey: j.d!,
      subject: "https://tik.andam.uk",
    });
    const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(h)!;
    expect(m[4]).toBe(pub);
    const claims = JSON.parse(Buffer.from(m[2]!, "base64url").toString());
    expect(claims.aud).toBe("https://web.push.apple.com");
    expect(claims.sub).toBe("https://tik.andam.uk");
    const ok = verify(
      "sha256",
      Buffer.from(`${m[1]}.${m[2]}`),
      { key: pair.publicKey, dsaEncoding: "ieee-p1363" },
      Buffer.from(m[3]!, "base64url"),
    );
    expect(ok).toBe(true);
  });

  it("says what each notification is about in the device's language", () => {
    const room = "0bccc7db-5d69-4f16-a603-21eff2dd5ce1";
    const base = { id: "n1", title: "", actor_id: "a1", actor_name: "Rojan" };
    expect(pushMessage({ ...base, kind: "live_started", body: room }, "ckb")).toMatchObject({
      title: "Rojan لایڤی دەست پێکرد",
      url: `/room/${room}`,
      tag: "live:a1",
    });
    expect(pushMessage({ ...base, kind: "live_started", body: "not a room" }, "en")).toBeNull();
    expect(pushMessage({ ...base, kind: "follow", body: "" }, "en")).toMatchObject({
      body: "Rojan started following you",
      url: "/profile/a1",
    });
    expect(pushMessage({ ...base, kind: "coins_received", body: "+5 coins" }, "ar")?.url).toBe(
      "/wallet",
    );
    expect(
      pushMessage({ ...base, actor_name: null, kind: "video_like", body: "" }, "en")?.body,
    ).toBe("Someone liked your video");
  });
});
