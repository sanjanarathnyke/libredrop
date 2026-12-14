import crypto from "node:crypto";
import { cookies } from "next/headers";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export const TURNSTILE_COOKIE = "libredrop_turnstile";
export const TURNSTILE_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

/**
 * Turnstile is optional: when both keys are provided the challenge is enforced,
 * otherwise the app stays fully usable (e.g. local development without keys).
 */
export function isTurnstileConfigured(): boolean {
  return Boolean(
    process.env.TURNSTILE_SECRET_KEY?.trim() &&
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim()
  );
}

/** Validates a Turnstile widget token against Cloudflare's siteverify endpoint. */
export async function verifyTurnstileToken(
  token: string,
  remoteIp?: string | null
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret || !token) return false;

  const params = new URLSearchParams({ secret, response: token });
  if (remoteIp) params.set("remoteip", remoteIp);

  try {
    const res = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params,
      cache: "no-store",
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

function signSessionValue(value: string): string | null {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return null;
  return crypto.createHmac("sha256", secret).update(`libredrop-turnstile:${value}`).digest("hex");
}

/** Creates a signed, expiring session value stored in an httpOnly cookie. */
export function createTurnstileSession(): string | null {
  const expiresAt = Math.floor(Date.now() / 1000) + TURNSTILE_SESSION_TTL_SECONDS;
  const signature = signSessionValue(String(expiresAt));
  if (!signature) return null;
  return `${expiresAt}.${signature}`;
}

export function isValidTurnstileSession(value: string | undefined | null): boolean {
  if (!value) return false;
  const [expiresRaw, signature] = value.split(".");
  if (!expiresRaw || !signature) return false;

  const expiresAt = Number(expiresRaw);
  if (!Number.isFinite(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) {
    return false;
  }

  const expected = signSessionValue(expiresRaw);
  if (!expected || expected.length !== signature.length) return false;

  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

/** True when the browser already passed the check (or Turnstile is disabled). */
export async function hasValidTurnstileSession(): Promise<boolean> {
  if (!isTurnstileConfigured()) return true;
  const store = await cookies();
  return isValidTurnstileSession(store.get(TURNSTILE_COOKIE)?.value);
}
