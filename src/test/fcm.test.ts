import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fcmAccessToken,
  fcmResult,
  firebaseFileKind,
  forgetAccessTokens,
  parseGoogleServices,
  parseServiceAccount,
  sendFcm,
  signJwt,
  type FcmServiceAccount,
} from "@/lib/fcm";

// A made-up Firebase project: a fresh key per test run, never a real one.
let pem = "";
let publicKey: CryptoKey;
const EMAIL = "firebase-adminsdk-abc12@kurdtik-test.iam.gserviceaccount.com";

function toPem(der: ArrayBuffer) {
  const b = new Uint8Array(der);
  let bin = "";
  for (const x of b) bin += String.fromCharCode(x);
  const lines = btoa(bin).match(/.{1,64}/g) ?? [];
  return `-----BEGIN PRIVATE KEY-----\n${lines.join("\n")}\n-----END PRIVATE KEY-----\n`;
}
const fromB64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

beforeAll(async () => {
  const pair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  );
  pem = toPem(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
  publicKey = pair.publicKey;
});

const keyFile = () =>
  JSON.stringify({
    type: "service_account",
    project_id: "kurdtik-test",
    private_key_id: "abc",
    private_key: pem,
    client_email: EMAIL,
    token_uri: "https://oauth2.googleapis.com/token",
  });
const appFile = (pkg = "uk.andam.kurdtik") =>
  JSON.stringify({
    project_info: { project_number: "123456789012", project_id: "kurdtik-test" },
    client: [
      {
        client_info: {
          mobilesdk_app_id: "1:123456789012:android:0000aaaa1111bbbb",
          android_client_info: { package_name: "com.example.other" },
        },
        api_key: [{ current_key: "AIzaOtherOtherOtherOtherOtherOther12" }],
      },
      {
        client_info: {
          mobilesdk_app_id: "1:123456789012:android:1234abcd5678ef90",
          android_client_info: { package_name: pkg },
        },
        api_key: [{ current_key: "AIzaSyDummyDummyDummyDummyDummyDummy1" }],
      },
    ],
  });

describe("Firebase files from the owner", () => {
  it("reads the service account key, also with escaped line breaks", () => {
    const sa = parseServiceAccount(keyFile());
    expect(sa?.project_id).toBe("kurdtik-test");
    expect(sa?.client_email).toBe(EMAIL);
    expect(sa?.private_key.startsWith("-----BEGIN PRIVATE KEY-----\n")).toBe(true);
    const escaped = keyFile().replace(/\\n/g, "\\\\n");
    expect(parseServiceAccount(escaped)?.private_key).toBe(sa?.private_key);
  });

  it("refuses anything that is not a service account key", () => {
    expect(parseServiceAccount("not json")).toBeNull();
    expect(parseServiceAccount(appFile())).toBeNull();
    const bad = JSON.parse(keyFile()) as Record<string, string>;
    bad["client_email"] = "someone@gmail.com";
    expect(parseServiceAccount(JSON.stringify(bad))).toBeNull();
  });

  it("finds the Kurd Tik app in google-services.json and nothing else", () => {
    expect(parseGoogleServices(appFile())).toEqual({
      appId: "1:123456789012:android:1234abcd5678ef90",
      apiKey: "AIzaSyDummyDummyDummyDummyDummyDummy1",
      projectId: "kurdtik-test",
      senderId: "123456789012",
    });
    expect(parseGoogleServices(appFile("com.example.another"))).toBeNull();
    expect(parseGoogleServices(keyFile())).toBeNull();
  });

  it("tells the two files apart by what is inside", () => {
    expect(firebaseFileKind(keyFile())).toBe("key");
    expect(firebaseFileKind(appFile())).toBe("app");
    expect(firebaseFileKind('{"hello":1}')).toBeNull();
    expect(firebaseFileKind("<html>")).toBeNull();
  });
});

describe("Sending to Android phones", () => {
  let sa: FcmServiceAccount;
  beforeEach(() => {
    sa = parseServiceAccount(keyFile())!;
    forgetAccessTokens();
  });

  it("signs a token request Google can check (RS256)", async () => {
    const jwt = await signJwt(sa, Date.UTC(2026, 11, 17, 8, 0, 0));
    const [head, claims, sig] = jwt.split(".");
    expect(JSON.parse(new TextDecoder().decode(fromB64url(head!)))).toEqual({
      alg: "RS256",
      typ: "JWT",
    });
    const c = JSON.parse(new TextDecoder().decode(fromB64url(claims!))) as Record<string, unknown>;
    expect(c).toMatchObject({
      iss: EMAIL,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
    });
    expect(Number(c["exp"]) - Number(c["iat"])).toBe(3600);
    const ok = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      publicKey,
      fromB64url(sig!),
      new TextEncoder().encode(`${head}.${claims}`),
    );
    expect(ok).toBe(true);
  });

  it("knows which answers remove a phone, which to retry and which are fine", () => {
    expect(fcmResult(200, { name: "projects/x/messages/1" })).toBe("ok");
    expect(fcmResult(404, null)).toBe("gone");
    expect(
      fcmResult(400, {
        error: {
          message: "The registration token is not a valid FCM registration token",
          details: [],
        },
      }),
    ).toBe("gone");
    expect(fcmResult(403, { error: { details: [{ errorCode: "SENDER_ID_MISMATCH" }] } })).toBe(
      "gone",
    );
    expect(fcmResult(400, { error: { details: [{ errorCode: "UNREGISTERED" }] } })).toBe("gone");
    expect(fcmResult(429, null)).toBe("retry");
    expect(fcmResult(503, null)).toBe("retry");
    expect(fcmResult(400, { error: { message: "Invalid JSON payload" } })).toBe("failed");
  });

  it("sends one data message with a cached access token", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fetcher = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init: init ?? {} });
      if (String(url).includes("oauth2"))
        return new Response(JSON.stringify({ access_token: "ya29.test", expires_in: 3599 }));
      return new Response(JSON.stringify({ name: "projects/kurdtik-test/messages/1" }));
    }) as unknown as typeof fetch;
    const token = "dAbC123_-:APA91bExampleToken0000";
    const data = {
      id: "n1",
      title: "Kurd Tik",
      body: "Saman is LIVE",
      url: "https://tik.andam.uk/room/1",
    };
    expect(await sendFcm(sa, token, data, { ttl: 1800, high: true }, fetcher)).toBe("ok");
    expect(await sendFcm(sa, token, data, { ttl: 1800, high: true }, fetcher)).toBe("ok");
    // One token exchange, two sends.
    expect(calls.filter((c) => c.url.includes("oauth2"))).toHaveLength(1);
    const send = calls.find((c) => c.url.includes("fcm.googleapis.com"))!;
    expect(send.url).toBe("https://fcm.googleapis.com/v1/projects/kurdtik-test/messages:send");
    expect((send.init.headers as Record<string, string>)["authorization"]).toBe("Bearer ya29.test");
    expect(JSON.parse(String(send.init.body))).toEqual({
      message: { token, data, android: { priority: "HIGH", ttl: "1800s" } },
    });
    const grant = new URLSearchParams(String(calls[0]!.init.body));
    expect(grant.get("grant_type")).toBe("urn:ietf:params:oauth:grant-type:jwt-bearer");
  });

  it("drops a broken token without asking Google, and reports a refused key", async () => {
    const fetcher = vi.fn() as unknown as typeof fetch;
    expect(await sendFcm(sa, "bad token!", {}, { ttl: 60, high: false }, fetcher)).toBe("gone");
    expect(fetcher).not.toHaveBeenCalled();
    const refuse = vi.fn(
      async () => new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 }),
    ) as unknown as typeof fetch;
    await expect(fcmAccessToken(sa, refuse)).rejects.toThrow("Google refused the key (400)");
  });
});
