"use client";

import { useEffect, useState } from "react";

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

export interface SiteOrigin {
  /** Site root URL without a trailing slash, e.g. https://libredrop.example.com */
  siteUrl: string;
  /** True when the origin is reachable outside the local network (public URL or tunnel). */
  isPublicOrigin: boolean;
}

/**
 * Resolves the URL devices should open to reach this app:
 * NEXT_PUBLIC_APP_URL first, then a live public tunnel, then the LAN IP.
 */
export function useSiteOrigin(): SiteOrigin {
  const [siteUrl, setSiteUrl] = useState("");
  const [isPublicOrigin, setIsPublicOrigin] = useState(false);

  // Origin is only knowable in the browser, so resolve it after mount to avoid
  // server/client hydration mismatches. Async results update state from callbacks.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const { protocol, hostname, port, origin } = window.location;
    const configuredEnvUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(
      /\/$/,
      ""
    );

    if (configuredEnvUrl) {
      setSiteUrl(configuredEnvUrl);
      setIsPublicOrigin(true);
      return;
    }

    const isLocalNetwork = isPrivateOrLocalHostname(hostname);
    setSiteUrl(origin);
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
              setSiteUrl(data.publicOrigin);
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
              setSiteUrl(`${protocol}//${data.ip}${portPart}`);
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
  /* eslint-enable react-hooks/set-state-in-effect */

  return { siteUrl, isPublicOrigin };
}
