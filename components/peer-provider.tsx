"use client";

import { createContext, useContext, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { usePeer } from "@/hooks/use-peer";
import { useBroadcast } from "@/hooks/use-broadcast";
import { TurnstileGate } from "@/components/turnstile-gate";

type PeerContextValue = ReturnType<typeof usePeer>;
type BroadcastContextValue = ReturnType<typeof useBroadcast>;

const PeerContext = createContext<PeerContextValue | null>(null);
const BroadcastContext = createContext<BroadcastContextValue | null>(null);

// Static, informational pages never open a PeerJS connection, so they are not
// gated. Everything else (/, /lobby, /broadcast, /CODE) is a transfer page.
const STATIC_ROUTES = ["/faq", "/guide", "/privacy", "/terms"];

function isTransferRoute(pathname: string | null): boolean {
  if (!pathname) return true;
  const clean = pathname.replace(/\/+$/, "") || "/";
  return !STATIC_ROUTES.some((route) => clean === route || clean.startsWith(`${route}/`));
}

function PeerProviderInner({ children }: { children: ReactNode }) {
  const peer = usePeer();
  const broadcast = useBroadcast();

  return (
    <PeerContext.Provider value={peer}>
      <BroadcastContext.Provider value={broadcast}>
        {children}
      </BroadcastContext.Provider>
    </PeerContext.Provider>
  );
}

export function PeerProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (!isTransferRoute(pathname)) {
    return <>{children}</>;
  }

  return (
    <TurnstileGate>
      <PeerProviderInner>{children}</PeerProviderInner>
    </TurnstileGate>
  );
}

export function usePeerContext(): PeerContextValue {
  const ctx = useContext(PeerContext);
  if (!ctx) {
    throw new Error("usePeerContext must be used inside PeerProvider");
  }
  return ctx;
}

export function useBroadcastContext(): BroadcastContextValue {
  const ctx = useContext(BroadcastContext);
  if (!ctx) {
    throw new Error("useBroadcastContext must be used inside PeerProvider");
  }
  return ctx;
}
