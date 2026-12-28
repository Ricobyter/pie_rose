import { cookies } from "next/headers";
import { forgiveAttempt, reserveAttempt } from "@/server/attemptLimiter";
import { getDatabase } from "@/server/database";
import { SESSION_COOKIE, fail, handle, readBody, reply, studioSecrets } from "@/server/studio";
import { SESSION_SECONDS, clientKey, createSession, pinMatches } from "@/server/studioAuth";

/** Sign in with the PIN. */
export async function POST(request: Request) {
  return handle(request, async () => {
    const secrets = studioSecrets();
    if (!secrets) return fail(503, "The studio is not configured.");

    const pin = (await readBody(request))?.pin;
    if (typeof pin !== "string" || !/^\d{6}$/.test(pin)) return fail(400, "Enter the six digits.");

    const db = await getDatabase();
    const client = clientKey(secrets, request.headers);
    const attempt = await reserveAttempt(db, client);
    if (!attempt.allowed) {
      const minutes = Math.ceil(attempt.retryAfter / 60);
      return fail(429, `Too many attempts. Try again in ${minutes} min.`, {
        "Retry-After": String(attempt.retryAfter),
      });
    }
    if (!pinMatches(secrets, pin)) return fail(401, "That PIN is not right.");

    await forgiveAttempt(db, client);
    (await cookies()).set(SESSION_COOKIE, createSession(secrets), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: SESSION_SECONDS,
    });
    return reply({ ok: true });
  });
}

/** Lock the studio again on this device. */
export async function DELETE(request: Request) {
  return handle(request, async () => {
    (await cookies()).delete(SESSION_COOKIE);
    return reply({ ok: true });
  });
}
