"use client";

import { useEffect, useState, type FormEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { extractCodeFromInput, normalizeDisplayCode } from "@/lib/protocol";

interface QrPanelProps {
  shareCode: string | null;
  initialJoinCode?: string | null;
  onJoinCode: (code: string) => void;
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]" ||
    hostname.endsWith(".local")
  ) {
    return true;
  }
  if (hostname.startsWith("192.168.") || hostname.startsWith("10.")) return true;
  const match172 = /^172\.(\d+)\./.exec(hostname);
  if (match172) {
    const second = Number(match172[1]);
    return second >= 16 && second <= 31;
  }
  return false;
}

async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback for plain HTTP LAN origins
    }
  }
  if (typeof document !== "undefined") {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
  return false;
}

export function QrPanel({
  shareCode,
  initialJoinCode,
  onJoinCode,
}: QrPanelProps) {
  const prefilled = initialJoinCode
    ? normalizeDisplayCode(initialJoinCode)
    : "";

  const [mode, setMode] = useState<"share" | "join">(
    prefilled ? "join" : "share"
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [baseOrigin, setBaseOrigin] = useState<string>("");
  const [isPublicOrigin, setIsPublicOrigin] = useState<boolean>(false);
  const [inputCode, setInputCode] = useState(prefilled);

  useEffect(() => {
    if (prefilled) {
      setInputCode(prefilled);
      setMode("join");
    }
  }, [prefilled]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const { protocol, hostname, port, origin } = window.location;
    const configuredEnvUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(
      /\/$/,
      ""
    );

    if (configuredEnvUrl) {
      setBaseOrigin(configuredEnvUrl);
      setIsPublicOrigin(true);
      return;
    }

    const isLocalNetwork = isPrivateOrLocalHostname(hostname);
    setBaseOrigin(origin);
    setIsPublicOrigin(!isLocalNetwork);

    if (!isLocalNetwork) return;

    let active = true;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    const checkOrigin = () => {
      fetch("/api/lan-ip", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            data: {
              publicOrigin?: string | null;
              ip?: string | null;
            } | null
          ) => {
            if (!active || !data) return;
            if (data.publicOrigin) {
              setBaseOrigin(data.publicOrigin);
              setIsPublicOrigin(true);
              if (pollTimer) {
                clearInterval(pollTimer);
                pollTimer = null;
              }
            } else if (
              data.ip &&
              (hostname === "localhost" ||
                hostname === "127.0.0.1" ||
                hostname === "[::1]")
            ) {
              const portPart = port ? `:${port}` : "";
              setBaseOrigin(`${protocol}//${data.ip}${portPart}`);
              setIsPublicOrigin(false);
            }
          }
        )
        .catch(() => {
          // Keep fallback origin
        });
    };

    checkOrigin();
    // Poll briefly so if `npm run dev:public` finishes starting the tunnel after page load, it updates automatically
    pollTimer = setInterval(checkOrigin, 3000);

    return () => {
      active = false;
      if (pollTimer) clearInterval(pollTimer);
    };
  }, []);

  // Clean site URL (NO auto-connect query param!) so sharing the link simply opens LibreDrop for your friend
  const siteUrl = baseOrigin;
  // QR code opens the Enter ID tab with this device's ID pre-filled (still requires tapping Request connection)
  const qrUrl =
    shareCode && baseOrigin
      ? `${baseOrigin}/?id=${encodeURIComponent(shareCode)}`
      : "";

  const handleCopySiteLink = async () => {
    if (!siteUrl) return;
    if (await copyText(siteUrl)) {
      setCopiedLink(true);
      toast.success("Site link copied — send it to your friend to open LibreDrop");
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      toast.error("Could not copy link");
    }
  };

  const handleCopyCode = async () => {
    if (!shareCode) return;
    if (await copyText(shareCode)) {
      setCopiedCode(true);
      toast.success("Share ID copied");
      setTimeout(() => setCopiedCode(false), 2000);
    } else {
      toast.error("Could not copy ID");
    }
  };

  const handlePasteCode = async () => {
    if (typeof navigator !== "undefined" && navigator.clipboard?.readText) {
      try {
        const text = await navigator.clipboard.readText();
        const parsed = extractCodeFromInput(text);
        if (parsed) {
          setInputCode(parsed.toUpperCase());
          return;
        }
      } catch {
        // Clipboard read permission denied or plain HTTP
      }
    }
    toast.error("Press Ctrl+V (or long-press) in the box to paste the ID.");
  };

  const handleJoinSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = extractCodeFromInput(inputCode);
    if (!parsed) {
      toast.error("Paste or type your friend's 6-character Share ID.");
      return;
    }
    if (shareCode && parsed.toUpperCase() === shareCode.toUpperCase()) {
      toast.error(
        `That is your own Share ID (${shareCode}). Paste your friend's Share ID here to ask their permission.`
      );
      return;
    }
    onJoinCode(parsed);
  };

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Segmented switcher */}
      <div className="grid w-full grid-cols-2 gap-1.5 rounded-base border-2 border-border bg-secondary-background p-1.5">
        <button
          type="button"
          onClick={() => setMode("share")}
          className={`flex h-10 items-center justify-center rounded-base text-sm font-heading transition-all ${
            mode === "share"
              ? "border-2 border-border bg-main text-main-foreground shadow-[3px_3px_0px_0px_#000]"
              : "border-2 border-transparent text-foreground hover:bg-background/50"
          }`}
        >
          My QR &amp; ID
        </button>
        <button
          type="button"
          onClick={() => setMode("join")}
          className={`flex h-10 items-center justify-center rounded-base text-sm font-heading transition-all ${
            mode === "join"
              ? "border-2 border-border bg-main text-main-foreground shadow-[3px_3px_0px_0px_#000]"
              : "border-2 border-transparent text-foreground hover:bg-background/50"
          }`}
        >
          Enter ID
        </button>
      </div>

      {mode === "share" ? (
        <>
          {/* Share ID card */}
          <div className="flex w-full items-center justify-between gap-3 rounded-base border-2 border-border bg-secondary-background px-4 py-3 shadow-shadow">
            <div className="text-left">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground/55">
                This device&apos;s Share ID
              </p>
              <p className="mt-0.5 font-mono text-2xl font-extrabold tracking-[0.22em] text-foreground">
                {shareCode ?? "······"}
              </p>
            </div>
            <button
              type="button"
              disabled={!shareCode}
              onClick={handleCopyCode}
              className="shrink-0 rounded-base border-2 border-border bg-secondary-background px-3.5 py-2 text-xs font-heading text-foreground shadow-[3px_3px_0px_0px_#000] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none disabled:pointer-events-none disabled:opacity-50"
            >
              {copiedCode ? "Copied" : "Copy ID"}
            </button>
          </div>

          {/* QR Code */}
          <div className="my-1 flex size-56 items-center justify-center rounded-base border-2 border-border bg-white p-4">
            {qrUrl ? (
              <QRCodeSVG value={qrUrl} size={190} level="M" />
            ) : (
              <span className="text-sm text-foreground/55">
                Generating ID...
              </span>
            )}
          </div>

          {/* Copy clean site link button (does NOT attach ?to= so opening the link never auto-requests!) */}
          <div className="w-full space-y-1.5">
            <Button
              type="button"
              size="lg"
              className="h-12 w-full text-base font-heading"
              disabled={!siteUrl}
              onClick={handleCopySiteLink}
            >
              {copiedLink ? "Copied site link" : "Copy site link"}
            </Button>
            {siteUrl && (
              <p className="truncate text-center font-mono text-[11px] text-foreground/65">
                {isPublicOrigin ? "Public: " : "Local Wi-Fi: "}
                {siteUrl}
              </p>
            )}
          </div>

          {/* Waiting banner (icon instead of emoji) */}
          <div className="flex w-full items-center justify-center gap-2 rounded-base border-2 border-border bg-[#fbd24c] px-4 py-3 text-center text-sm font-heading text-foreground">
            <span>Waiting for another device to connect...</span>
          </div>
        </>
      ) : (
        <div className="flex w-full flex-col gap-4 pt-1">
          <form
            onSubmit={handleJoinSubmit}
            className="flex w-full flex-col gap-3.5"
          >
            <div className="flex items-center justify-between gap-3 rounded-base border-2 border-border bg-secondary-background px-4 py-3 shadow-shadow">
              <div className="min-w-0 flex-1 text-left">
                <label
                  htmlFor="join-share-id"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-foreground/55"
                >
                  Friend&apos;s Share ID
                </label>
                <input
                  id="join-share-id"
                  type="text"
                  value={inputCode}
                  onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                  placeholder="7GXFFU"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  autoFocus
                  className="mt-0.5 w-full bg-transparent font-mono text-2xl font-extrabold tracking-[0.22em] text-foreground placeholder:text-foreground/25 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handlePasteCode}
                className="shrink-0 rounded-base border-2 border-border bg-secondary-background px-3.5 py-2 text-xs font-heading text-foreground shadow-[3px_3px_0px_0px_#000] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
              >
                Paste
              </button>
            </div>

            <Button
              type="submit"
              size="lg"
              className="h-12 w-full text-base font-heading"
              disabled={!inputCode.trim()}
            >
              Request connection
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
