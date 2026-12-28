import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const SESSION_SECONDS = 30 * 24 * 60 * 60;

export interface StudioSecrets {
  pin: string;
  secret: string;
}

/** null unless both are set properly: the studio then stays shut. */
export function readSecrets(env: Record<string, string | undefined>): StudioSecrets | null {
  const { STUDIO_PIN: pin, SESSION_SECRET: secret } = env;
  if (!pin || !/^\d{6}$/.test(pin) || !secret || secret.length < 32) return null;
  return { pin, secret };
}

const mac = (key: string, message: string) => createHmac("sha256", key).update(message).digest();

/** Compares digests, so the time taken says nothing about the PIN. */
export function pinMatches({ pin, secret }: StudioSecrets, candidate: string): boolean {
  return timingSafeEqual(mac(secret, pin), mac(secret, candidate));
}

// The PIN is part of the key, so changing it signs every session out.
const sign = ({ pin, secret }: StudioSecrets, payload: string) =>
  mac(`${secret}:${pin}`, payload).toString("base64url");

export function createSession(secrets: StudioSecrets, now = Date.now()): string {
  const payload = `${Math.floor(now / 1000) + SESSION_SECONDS}.${randomBytes(12).toString("base64url")}`;
  return `${payload}.${sign(secrets, payload)}`;
}

export function verifySession(secrets: StudioSecrets, token: string | undefined, now = Date.now()) {
  const [expires, nonce, signature, extra] = token?.split(".") ?? [];
  if (!expires || !nonce || !signature || extra !== undefined) return false;
  const expected = Buffer.from(sign(secrets, `${expires}.${nonce}`));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
  return Number(expires) > now / 1000;
}

/** Cross-site request forgery check for requests that change something. */
export function isSameOrigin(headers: Headers): boolean {
  if (headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = headers.get("origin");
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  return !!origin && !!host && URL.parse(origin)?.host === host;
}

/**
 * Identifies a caller for rate limiting without storing the address. Vercel
 * sets these headers itself; elsewhere the limit for everyone is the backstop.
 */
export function clientKey({ secret }: StudioSecrets, headers: Headers): string {
  const address =
    headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  return `client:${mac(secret, address).toString("base64url")}`;
}
