"use client";

import { createContext, useContext, type ReactNode } from "react";
import { usePeer } from "@/hooks/use-peer";
import { useBroadcast } from "@/hooks/use-broadcast";

type PeerContextValue = ReturnType<typeof usePeer>;
type BroadcastContextValue = ReturnType<typeof useBroadcast>;

const PeerContext = createContext<PeerContextValue | null>(null);
const BroadcastContext = createContext<BroadcastContextValue | null>(null);

export function PeerProvider({ children }: { children: ReactNode }) {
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

