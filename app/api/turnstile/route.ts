import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import {
  TURNSTILE_COOKIE,
  TURNSTILE_SESSION_TTL_SECONDS,
  createTurnstileSession,
  hasValidTurnstileSession,
  isTurnstileConfigured,
  verifyTurnstileToken,
} from "@/lib/turnstile";

/** Lets the client know whether a challenge is required and already passed. */
export async function GET() {
  await connection();

  if (!isTurnstileConfigured()) {
    return Response.json({ configured: false, verified: true });
  }

  return Response.json({
    configured: true,
    verified: await hasValidTurnstileSession(),
  });
}

/** Exchanges a valid Turnstile token for an httpOnly session cookie. */
export async function POST(request: Request) {
  if (!isTurnstileConfigured()) {
    return Response.json({ ok: true, configured: false });
  }

  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  if (!token) {
    return Response.json({ ok: false, error: "Missing Turnstile token." }, { status: 400 });
  }

  const forwardedFor = (await headers()).get("x-forwarded-for");
  const remoteIp = forwardedFor?.split(",")[0]?.trim() || null;

  const verified = await verifyTurnstileToken(token, remoteIp);
  if (!verified) {
    return Response.json(
      { ok: false, error: "Turnstile verification failed." },
      { status: 403 }
    );
  }

  const session = createTurnstileSession();
  if (!session) {
    return Response.json({ ok: false, error: "Turnstile is not configured." }, { status: 500 });
  }

  const store = await cookies();
  store.set(TURNSTILE_COOKIE, session, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TURNSTILE_SESSION_TTL_SECONDS,
  });

  return Response.json({ ok: true });
}
