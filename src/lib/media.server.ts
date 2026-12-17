import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";

export type MediaConfig = {
  url: string | undefined;
  key: string | undefined;
  secret: string | undefined;
};
export function requireMediaConfig(c: MediaConfig) {
  if (!c.url || !c.key || !c.secret) throw new Error("Live video is not configured");
  // A secret copied from a dashboard's masked field ("•••") or with stray spaces can never sign.
  if (/[^\x21-\x7e]/.test(c.key + c.secret)) throw new Error("Live video is not configured");
  const u = new URL(c.url);
  if (u.protocol !== "wss:" && u.protocol !== "https:")
    throw new Error("Secure media URL required");
  return { url: u, key: c.key, secret: new TextEncoder().encode(c.secret) };
}
export type PublishSource = "camera" | "microphone" | "screen_share" | "screen_share_audio";
/** LiveKit TrackSource enum values for the RoomService API. */
const SOURCE_CODE: Record<PublishSource, number> = {
  camera: 1,
  microphone: 2,
  screen_share: 3,
  screen_share_audio: 4,
};
export async function signMediaToken(
  c: MediaConfig,
  identity: string,
  room: string,
  publish: boolean,
  sources: PublishSource[] = ["camera", "microphone"],
) {
  const config = requireMediaConfig(c);
  // nbf is the signing time, never 0: LiveKit Cloud rejects ("invalid token: revoked") every
  // token whose nbf is before a participant's revocation time, so with nbf=0 a person once
  // disconnected that way could never rejoin the room, however many new tokens they got.
  const now = Math.floor(Date.now() / 1000);
  // LiveKit's documented HS256 grants; jose uses WebCrypto rather than a Node-only SDK.
  return new SignJWT({
    video: {
      roomJoin: true,
      room,
      canPublish: publish,
      canSubscribe: true,
      canPublishData: false,
      // Publishers mark themselves away (participant attribute kt_away) while their app is in
      // the background, so viewers see "LIVE paused" instead of a frozen stage.
      ...(publish ? { canPublishSources: sources, canUpdateOwnMetadata: true } : {}),
    },
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(config.key)
    .setSubject(identity)
    .setIssuedAt(now)
    .setNotBefore(now)
    .setExpirationTime(now + 300)
    .sign(config.secret);
}
export async function terminateMediaRoom(room: string, c: MediaConfig) {
  const config = requireMediaConfig(c);
  const token = await new SignJWT({ video: { roomCreate: true, room } })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(config.key)
    .setIssuedAt()
    .setExpirationTime("1m")
    .sign(config.secret);
  config.url.protocol = "https:";
  const response = await fetch(new URL("/twirp/livekit.RoomService/DeleteRoom", config.url), {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ room }),
    redirect: "manual",
  });
  if (!response.ok && response.status !== 404)
    throw new Error(`Media termination failed (${response.status})`);
}
/**
 * Changes what a connected participant may publish (LiveKit unpublishes tracks it no longer
 * allows), so a removed or host-muted guest loses the stage without trusting their client.
 */
export async function updateMediaPermission(
  room: string,
  identity: string,
  sources: PublishSource[],
  c: MediaConfig,
) {
  const config = requireMediaConfig(c);
  const token = await new SignJWT({ video: { roomAdmin: true, room } })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(config.key)
    .setIssuedAt()
    .setExpirationTime("1m")
    .sign(config.secret);
  config.url.protocol = "https:";
  const response = await fetch(
    new URL("/twirp/livekit.RoomService/UpdateParticipant", config.url),
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        room,
        identity,
        permission: {
          canSubscribe: true,
          canPublish: sources.length > 0,
          canPublishData: false,
          canUpdateMetadata: sources.length > 0,
          canPublishSources: sources.map((s) => SOURCE_CODE[s]),
        },
      }),
      redirect: "manual",
    },
  );
  // 404: the guest is not connected right now; their next token already carries the change.
  if (!response.ok && response.status !== 404)
    throw new Error(`Media permission update failed (${response.status})`);
}
export async function verifiedMediaWebhook(
  body: string,
  authorization: string | null,
  c: MediaConfig,
) {
  const config = requireMediaConfig(c);
  if (!authorization) throw new Error("Webhook signature required");
  const raw = authorization.startsWith("Bearer ") ? authorization.slice(7) : authorization;
  const result = await jwtVerify(raw, config.secret, {
    issuer: config.key,
    algorithms: ["HS256"],
    maxTokenAge: "5m",
  });
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body)),
  );
  const hash = btoa(String.fromCharCode(...digest));
  if (result.payload["sha256"] !== hash) throw new Error("Webhook body mismatch");
  return z
    .object({
      id: z.string().min(1).max(200),
      event: z.string().min(1).max(80),
      createdAt: z.coerce.number().int().positive(),
      room: z.object({ name: z.string(), sid: z.string() }),
      participant: z.object({ identity: z.string() }).optional(),
      // Protobuf JSON leaves out default values: an audio track (type AUDIO = 0) has no "type".
      track: z.object({ type: z.union([z.number(), z.string()]).optional() }).optional(),
    })
    .parse(JSON.parse(body));
}
