"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const SCRIPT_MARKER = "libredropTurnstile";

interface TurnstileRenderOptions {
  sitekey: string;
  theme?: "light" | "dark" | "auto";
  size?: "normal" | "flexible" | "compact";
  callback?: (token: string) => void;
  "error-callback"?: () => void;
  "expired-callback"?: () => void;
  "timeout-callback"?: () => void;
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<void> | null = null;

function waitForApi(timeoutMs = 10_000): Promise<void> {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now();
    const tick = () => {
      if (window.turnstile) {
        resolve();
        return;
      }
      if (Date.now() - startedAt > timeoutMs) {
        reject(new Error("Turnstile script did not load."));
        return;
      }
      window.setTimeout(tick, 100);
    };
    tick();
  });
}

function loadTurnstileScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>("script[data-libredrop-turnstile]");
    const fail = () => {
      scriptPromise = null;
      reject(new Error("Could not load Turnstile."));
    };

    if (existing) {
      waitForApi().then(resolve).catch(fail);
      return;
    }

    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.dataset[SCRIPT_MARKER] = "";
    script.onload = () => {
      waitForApi().then(resolve).catch(fail);
    };
    script.onerror = fail;
    document.head.appendChild(script);
  });

  return scriptPromise;
}

function TurnstileWidget({
  siteKey,
  onSuccess,
  onFailure,
}: {
  siteKey: string;
  onSuccess: (token: string) => void;
  onFailure: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onSuccessRef = useRef(onSuccess);
  const onFailureRef = useRef(onFailure);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
    onFailureRef.current = onFailure;
  });

  useEffect(() => {
    let cancelled = false;
    let widgetId: string | null = null;

    loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return;
        widgetId = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: "light",
          callback: (token) => onSuccessRef.current(token),
          "error-callback": () => onFailureRef.current(),
          "expired-callback": () => {
            // Turnstile refreshes expired tokens on its own; nothing to do.
          },
        });
      })
      .catch(() => {
        if (!cancelled) onFailureRef.current();
      });

    return () => {
      cancelled = true;
      if (widgetId && window.turnstile) {
        try {
          window.turnstile.remove(widgetId);
        } catch {
          // Widget already removed.
        }
      }
    };
  }, [siteKey]);

  return <div ref={containerRef} className="flex min-h-[65px] w-full items-center justify-center" />;
}

type Phase = "checking" | "challenge" | "verifying" | "verified" | "error";

/**
 * Blocks the transfer UI (and the peer/signaling connection) until this browser
 * passes a Cloudflare Turnstile challenge. Renders children untouched when no
 * site key is configured, so local development keeps working.
 */
export function TurnstileGate({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>(SITE_KEY ? "checking" : "verified");
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!SITE_KEY) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/turnstile", { cache: "no-store" });
        const data = (await res.json()) as { verified?: boolean };
        if (!cancelled) setPhase(data.verified ? "verified" : "challenge");
      } catch {
        if (!cancelled) setPhase("challenge");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const submitToken = useCallback(async (token: string) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setPhase("verifying");
    setError(null);

    try {
      const res = await fetch("/api/turnstile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!res.ok) throw new Error("Verification rejected");
      setPhase("verified");
    } catch {
      setError("We couldn't verify this browser. Please try again.");
      setPhase("error");
    } finally {
      submittingRef.current = false;
    }
  }, []);

  const handleWidgetFailure = useCallback(() => {
    setError("The security check could not be loaded. Check your connection and retry.");
    setPhase("error");
  }, []);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((value) => value + 1);
    setPhase("challenge");
  }, []);

  if (phase === "verified") {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen w-full flex-1 items-center justify-center bg-background px-5 py-12">
      <Card className="w-full max-w-md bg-secondary-background">
        <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
          <div className="flex size-12 items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground shadow-shadow">
            {phase === "error" ? (
              <ShieldAlert className="size-6" />
            ) : (
              <ShieldCheck className="size-6" />
            )}
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-heading text-foreground">Quick security check</h1>
            <p className="text-sm text-foreground/70">
              LibreDrop uses Cloudflare Turnstile to keep bots away. This happens once per
              browser session.
            </p>
          </div>

          {phase === "checking" && (
            <p className="flex items-center gap-2 text-sm text-foreground/70">
              <Loader2 className="size-4 animate-spin" />
              Checking your browser…
            </p>
          )}

          {phase === "verifying" && (
            <p className="flex items-center gap-2 text-sm text-foreground/70">
              <Loader2 className="size-4 animate-spin" />
              Verifying…
            </p>
          )}

          {(phase === "challenge" || phase === "error") && SITE_KEY && (
            <TurnstileWidget
              key={attempt}
              siteKey={SITE_KEY}
              onSuccess={(token) => void submitToken(token)}
              onFailure={handleWidgetFailure}
            />
          )}

          {phase === "error" && (
            <>
              {error && <p className="text-sm text-foreground/75">{error}</p>}
              <Button className="h-11 w-full" onClick={retry}>
                Try again
              </Button>
            </>
          )}

          <p className="text-[11px] text-foreground/50">
            Protected by Cloudflare Turnstile. No file data is sent anywhere.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
