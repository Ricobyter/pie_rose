import "server-only";
import { cookies } from "next/headers";
import { isSameOrigin, readSecrets, verifySession } from "./studioAuth";

export const SESSION_COOKIE = "studio_session";

export const studioSecrets = () => readSecrets(process.env);

export async function hasSession(): Promise<boolean> {
  const secrets = studioSecrets();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return !!secrets && verifySession(secrets, token);
}

export function reply(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export const fail = (status: number, error: string, headers?: Record<string, string>) =>
  reply({ error }, status, headers);

/** A small JSON body, or null. */
export async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  if (Number(request.headers.get("content-length")) > 8_192) return null;
  try {
    const text = await request.text();
    if (text.length > 8_192) return null;
    const body: unknown = JSON.parse(text);
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Runs a studio request: same origin for changes, and failures kept private. */
export async function handle(request: Request, run: () => Promise<Response>): Promise<Response> {
  if (request.method !== "GET" && !isSameOrigin(request.headers)) {
    return fail(403, "This request was refused.");
  }
  try {
    return await run();
  } catch (error) {
    console.error("studio:", error);
    return fail(503, "The quote library is unavailable. Please try again.");
  }
}

/** `handle` for everything that needs a signed-in studio. */
export function withSession(request: Request, run: () => Promise<Response>) {
  return handle(request, async () =>
    (await hasSession()) ? run() : fail(401, "Enter your PIN to continue."),
  );
}
