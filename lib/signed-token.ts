const encoder = new TextEncoder();

export const GOOGLE_ONBOARDING_COOKIE = "tib_google_onboarding";
export const ADMIN_GOOGLE_VERIFY_STATE_COOKIE = "tib_admin_gverify_state";

export interface GoogleOnboardingPayload {
  email: string;
  firstName: string;
  lastName: string;
  image?: string | null;
}

export interface OneTimeLoginPayload {
  purpose: "google_onboarding_login";
  userId: string;
  email: string;
}

function getSecret(): string {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET / NEXTAUTH_SECRET no está configurado");
  }
  return secret;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function getHmacKey(): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signPayload<T>(data: T, ttlSeconds: number): Promise<string> {
  const envelope = {
    data,
    exp: Date.now() + ttlSeconds * 1000,
  };
  const payloadB64 = toBase64Url(encoder.encode(JSON.stringify(envelope)));
  const key = await getHmacKey();
  const sigBuffer = await globalThis.crypto.subtle.sign("HMAC", key, encoder.encode(payloadB64));
  const sigB64 = toBase64Url(new Uint8Array(sigBuffer));
  return `${payloadB64}.${sigB64}`;
}

export async function verifyPayload<T>(token: string | undefined | null): Promise<T | null> {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  try {
    const key = await getHmacKey();
    const sigBytes = fromBase64Url(sigB64);
    const valid = await globalThis.crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes.buffer as ArrayBuffer,
      encoder.encode(payloadB64)
    );
    if (!valid) return null;

    const json = new TextDecoder().decode(fromBase64Url(payloadB64));
    const envelope = JSON.parse(json) as { data: T; exp: number };
    if (!envelope.exp || Date.now() > envelope.exp) return null;

    return envelope.data;
  } catch {
    return null;
  }
}
