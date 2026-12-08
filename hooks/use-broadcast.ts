"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type Peer from "peerjs";
import type { DataConnection } from "peerjs";
import { toast } from "sonner";
import {
  CHUNK_SIZE,
  MAX_BUFFERED_AMOUNT,
  MAX_FILE_SIZE,
  broadcastCodeToPeerId,
  generateShortCode,
  isProtocolMessage,
  normalizeDisplayCode,
  peerIdToCode,
  type Message,
  type TransferItem,
} from "@/lib/protocol";

const FALLBACK_ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.cloudflare.com:3478" },
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:global.stun.twilio.com:3478" },
  {
    urls: [
      "turn:eu-0.turn.peerjs.com:3478",
      "turn:us-0.turn.peerjs.com:3478",
      "turn:eu-0.turn.peerjs.com:3478?transport=tcp",
      "turn:us-0.turn.peerjs.com:3478?transport=tcp",
    ],
    username: "peerjs",
    credential: "peerjsp",
  },
];

const CONNECT_TIMEOUT_MS = 30_000;

export type BroadcastRole = "host" | "listener";
export type ListenerStatus = "idle" | "connecting" | "connected" | "disconnected" | "error";

export interface BroadcastListener {
  peerId: string;
  code: string;
}

interface PendingRequest {
  peerId: string;
  code: string;
  conn: DataConnection;
}

interface IncomingBuffer {
  id: string;
  name: string;
  size: number;
  mime: string;
  chunks: ArrayBuffer[];
  receivedBytes: number;
}

interface QueuedFile {
  id: string;
  file: File;
}

async function loadIceConfig(): Promise<RTCIceServer[]> {
  try {
    const res = await fetch("/api/ice", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { iceServers?: RTCIceServer[] };
      if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
        return data.iceServers;
      }
    }
  } catch {
    // Fallback
  }
  return FALLBACK_ICE_SERVERS;
}

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function toArrayBuffer(data: unknown): ArrayBuffer | null {
  if (data instanceof ArrayBuffer) return data;
  if (ArrayBuffer.isView(data)) {
    return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
  }
  return null;
}

export function useBroadcast() {
  const [role, setRole] = useState<BroadcastRole>("host");
  const [broadcastCode, setBroadcastCode] = useState<string | null>(null);
  const [listeners, setListeners] = useState<BroadcastListener[]>([]);
  const [pendingRequests, setPendingRequests] = useState<PendingRequest[]>([]);
  const [listenerStatus, setListenerStatus] = useState<ListenerStatus>("idle");
  const [targetCode, setTargetCode] = useState<string | null>(null);
  const [roomPeers, setRoomPeers] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transfers, setTransfers] = useState<TransferItem[]>([]);
  const [sessionKey, setSessionKey] = useState(0);

  const peerRef = useRef<Peer | null>(null);
  const listenerConnsRef = useRef<Map<string, DataConnection>>(new Map());
  const approvedHostPeersRef = useRef<Set<string>>(new Set());
  const hostConnRef = useRef<DataConnection | null>(null);
  const listenerAcceptedRef = useRef(false);
  const helloTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const connectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const incomingRef = useRef<Map<string, IncomingBuffer>>(new Map());
  const sendQueueRef = useRef<QueuedFile[]>([]);
  const isSendingRef = useRef(false);
  const blobUrlsRef = useRef<string[]>([]);

  const clearTimers = useCallback(() => {
    if (helloTimerRef.current) {
      clearInterval(helloTimerRef.current);
      helloTimerRef.current = null;
    }
    if (connectTimeoutRef.current) {
      clearTimeout(connectTimeoutRef.current);
      connectTimeoutRef.current = null;
    }
  }, []);

  const cleanupBlobs = useCallback(() => {
    for (const url of blobUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    blobUrlsRef.current = [];
  }, []);

  const safeSend = useCallback((conn: DataConnection, msg: Message) => {
    if (!conn.open) return false;
    try {
      conn.send(msg);
      return true;
    } catch {
      return false;
    }
  }, []);

  const updateTransfer = useCallback(
    (id: string, updater: (item: TransferItem) => TransferItem) => {
      setTransfers((prev) => prev.map((item) => (item.id === id ? updater(item) : item)));
    },
    []
  );

  const handleListenerData = useCallback(
    (conn: DataConnection, raw: unknown) => {
      if (!isProtocolMessage(raw) || conn !== hostConnRef.current) return;

      if (raw.type === "accept") {
        clearTimers();
        if (!listenerAcceptedRef.current) {
          listenerAcceptedRef.current = true;
          setListenerStatus("connected");
          toast.success("Joined broadcast! Waiting for files.");
        }
        return;
      }

      if (raw.type === "reject") {
        clearTimers();
        listenerAcceptedRef.current = false;
        conn.close();
        hostConnRef.current = null;
        setErrorMessage("Broadcast host declined your request.");
        setListenerStatus("error");
        toast.error("Request declined.");
        return;
      }

      if (raw.type === "peers") {
        setRoomPeers(Array.isArray(raw.peers) ? raw.peers : []);
        return;
      }

      if (!listenerAcceptedRef.current) return;

      if (raw.type === "meta") {
        if (raw.size > MAX_FILE_SIZE) {
          toast.error(`Skipped "${raw.name}": exceeds 100 MB limit.`);
          return;
        }
        incomingRef.current.set(raw.id, {
          id: raw.id,
          name: raw.name,
          size: raw.size,
          mime: raw.mime,
          chunks: [],
          receivedBytes: 0,
        });
        setTransfers((prev) => [
          {
            id: raw.id,
            name: raw.name,
            size: raw.size,
            mime: raw.mime,
            direction: "receive",
            status: "transferring",
            bytesHandled: 0,
          },
          ...prev,
        ]);
        return;
      }

      if (raw.type === "chunk") {
        const buf = incomingRef.current.get(raw.id);
        if (!buf) return;
        const ab = toArrayBuffer(raw.data);
        if (!ab) return;
        buf.chunks.push(ab);
        buf.receivedBytes += ab.byteLength;
        updateTransfer(raw.id, (item) => ({
          ...item,
          bytesHandled: Math.min(buf.receivedBytes, buf.size),
        }));
        return;
      }

      if (raw.type === "done") {
        const buf = incomingRef.current.get(raw.id);
        if (!buf) return;
        incomingRef.current.delete(raw.id);
        const blob = new Blob(buf.chunks, {
          type: buf.mime || "application/octet-stream",
        });
        const blobUrl = URL.createObjectURL(blob);
        blobUrlsRef.current.push(blobUrl);
        updateTransfer(raw.id, (item) => ({
          ...item,
          status: "done",
          bytesHandled: buf.size,
          blobUrl,
        }));
        toast.success(`Received "${buf.name}"`);
      }
    },
    [clearTimers, updateTransfer]
  );

  useEffect(() => {
    let cancelled = false;
    let idRetries = 0;

    clearTimers();
    setBroadcastCode(null);
    setListeners([]);
    setPendingRequests([]);
    setListenerStatus("idle");
    setRole("host");
    setTargetCode(null);
    setRoomPeers([]);
    setErrorMessage(null);
    setTransfers([]);
    cleanupBlobs();
    listenerConnsRef.current.clear();
    approvedHostPeersRef.current.clear();
    hostConnRef.current = null;
    listenerAcceptedRef.current = false;
    incomingRef.current.clear();
    sendQueueRef.current = [];
    isSendingRef.current = false;

    async function startPeer() {
      const [{ default: PeerCtor }, iceServers] = await Promise.all([
        import("peerjs"),
        loadIceConfig(),
      ]);
      if (cancelled) return;

      const customId = broadcastCodeToPeerId(generateShortCode());
      const peer = new PeerCtor(customId, {
        pingInterval: 5000,
        config: {
          iceServers,
          sdpSemantics: "unified-plan",
          iceCandidatePoolSize: 10,
        },
      });
      peerRef.current = peer;

      peer.on("open", (id) => {
        if (cancelled) return;
        setBroadcastCode(peerIdToCode(id));
      });

      peer.on("disconnected", () => {
        if (cancelled || peer.destroyed) return;
        setTimeout(() => {
          if (!cancelled && !peer.destroyed && peer.disconnected) {
            try {
              peer.reconnect();
            } catch {
              // Ignore
            }
          }
        }, 800);
      });

      peer.on("connection", (conn) => {
        if (cancelled) return;
        const remoteCode = peerIdToCode(conn.peer) || "DEVICE";

        conn.on("data", (raw) => {
          if (!isProtocolMessage(raw)) return;
          if (raw.type === "hello" && approvedHostPeersRef.current.has(conn.peer)) {
            safeSend(conn, { type: "accept" });
          }
        });

        conn.on("open", () => {
          if (approvedHostPeersRef.current.has(conn.peer)) {
            safeSend(conn, { type: "accept" });
          }
        });

        conn.on("close", () => {
          approvedHostPeersRef.current.delete(conn.peer);
          listenerConnsRef.current.delete(conn.peer);
          setListeners((prev) => prev.filter((l) => l.peerId !== conn.peer));
          setPendingRequests((prev) => prev.filter((p) => p.peerId !== conn.peer));
        });

        setPendingRequests((prev) => {
          if (prev.some((p) => p.peerId === conn.peer)) return prev;
          return [...prev, { peerId: conn.peer, code: remoteCode, conn }];
        });
      });

      peer.on("error", (err) => {
        if (cancelled) return;
        if (err.type === "unavailable-id" && idRetries < 4) {
          idRetries += 1;
          peer.destroy();
          void startPeer();
          return;
        }
        if (err.type === "peer-unavailable") {
          clearTimers();
          setErrorMessage(
            "Broadcast ID not found. Make sure you entered a Broadcast ID (not a 1-to-1 File sharing ID) and the host's page is open."
          );
          setListenerStatus("error");
          toast.error("Broadcast ID not found.");
          return;
        }
        toast.error(err.message || "Signaling error.");
      });
    }

    void startPeer();

    const onVisibilityChange = () => {
      if (
        document.visibilityState === "visible" &&
        peerRef.current &&
        !peerRef.current.destroyed &&
        peerRef.current.disconnected
      ) {
        try {
          peerRef.current.reconnect();
        } catch {
          // Ignore
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      clearTimers();
      for (const conn of listenerConnsRef.current.values()) {
        conn.close();
      }
      listenerConnsRef.current.clear();
      hostConnRef.current?.close();
      hostConnRef.current = null;
      peerRef.current?.destroy();
      peerRef.current = null;
      cleanupBlobs();
    };
  }, [sessionKey, clearTimers, cleanupBlobs, safeSend]);

  const joinBroadcast = useCallback(
    (rawCode: string) => {
      const clean = normalizeDisplayCode(rawCode);
      const targetPeerId = broadcastCodeToPeerId(clean);
      const peer = peerRef.current;
      if (!peer || peer.destroyed || !targetPeerId) {
        toast.error("Still connecting to signaling server. Try again in a moment.");
        return;
      }
      if (peer.disconnected) {
        peer.reconnect();
      }

      if (targetPeerId === peer.id) {
        toast.error("That is your own Broadcast ID.");
        return;
      }

      clearTimers();
      hostConnRef.current?.close();
      listenerAcceptedRef.current = false;
      setRole("listener");
      setTargetCode(clean);
      setErrorMessage(null);
      setListenerStatus("connecting");

      const conn = peer.connect(targetPeerId, { reliable: true });
      hostConnRef.current = conn;

      conn.on("data", (data) => handleListenerData(conn, data));

      conn.on("open", () => {
        if (connectTimeoutRef.current) {
          clearTimeout(connectTimeoutRef.current);
          connectTimeoutRef.current = null;
        }
        const sendHello = () => {
          if (!conn.open || listenerAcceptedRef.current) return;
          safeSend(conn, { type: "hello" });
        };
        sendHello();
        if (helloTimerRef.current) clearInterval(helloTimerRef.current);
        helloTimerRef.current = setInterval(sendHello, 1200);
      });

      conn.on("close", () => {
        if (hostConnRef.current === conn) {
          clearTimers();
          hostConnRef.current = null;
          listenerAcceptedRef.current = false;
          setListenerStatus((prev) => (prev === "error" ? prev : "disconnected"));
        }
      });

      connectTimeoutRef.current = setTimeout(() => {
        if (!conn.open && !listenerAcceptedRef.current && hostConnRef.current === conn) {
          conn.close();
          hostConnRef.current = null;
          setErrorMessage("Timed out reaching broadcast host.");
          setListenerStatus("error");
        }
      }, CONNECT_TIMEOUT_MS);
    },
    [clearTimers, handleListenerData, safeSend]
  );

  // Keep all connected listeners synced with the current room device list
  useEffect(() => {
    if (role !== "host" || !broadcastCode) return;
    const msg: Message = {
      type: "peers",
      host: broadcastCode,
      peers: listeners.map((l) => l.code),
    };
    for (const conn of listenerConnsRef.current.values()) {
      if (conn.open) {
        safeSend(conn, msg);
      }
    }
  }, [role, broadcastCode, listeners, safeSend]);

  const allowListener = useCallback(
    (peerId: string) => {
      const req = pendingRequests.find((p) => p.peerId === peerId);
      if (!req) return;
      setPendingRequests((prev) => prev.filter((p) => p.peerId !== peerId));
      approvedHostPeersRef.current.add(peerId);
      listenerConnsRef.current.set(peerId, req.conn);
      setListeners((prev) =>
        prev.some((l) => l.peerId === peerId)
          ? prev
          : [...prev, { peerId, code: req.code }]
      );
      if (req.conn.open) {
        safeSend(req.conn, { type: "accept" });
      }
      toast.success(`Device ${req.code} joined the broadcast.`);
    },
    [pendingRequests, safeSend]
  );

  const declineListener = useCallback(
    (peerId: string) => {
      const req = pendingRequests.find((p) => p.peerId === peerId);
      if (!req) return;
      setPendingRequests((prev) => prev.filter((p) => p.peerId !== peerId));
      if (req.conn.open) {
        safeSend(req.conn, { type: "reject" });
        setTimeout(() => req.conn.close(), 150);
      } else {
        req.conn.close();
      }
    },
    [pendingRequests, safeSend]
  );

  const kickListener = useCallback((peerId: string) => {
    approvedHostPeersRef.current.delete(peerId);
    const conn = listenerConnsRef.current.get(peerId);
    if (conn) {
      conn.close();
      listenerConnsRef.current.delete(peerId);
    }
    setListeners((prev) => prev.filter((l) => l.peerId !== peerId));
  }, []);

  const waitForAllBuffers = useCallback(async (conns: DataConnection[]) => {
    while (
      conns.some(
        (c) => c.open && c.dataChannel && c.dataChannel.bufferedAmount > MAX_BUFFERED_AMOUNT
      )
    ) {
      await new Promise((r) => setTimeout(r, 25));
    }
  }, []);

  const processBroadcastQueue = useCallback(async () => {
    if (isSendingRef.current) return;
    isSendingRef.current = true;
    try {
      while (sendQueueRef.current.length > 0) {
        const next = sendQueueRef.current.shift();
        if (!next) break;
        const activeConns = Array.from(listenerConnsRef.current.values()).filter(
          (c) => c.open
        );
        if (activeConns.length === 0) {
          updateTransfer(next.id, (item) => ({
            ...item,
            status: "error",
            error: "No listeners connected",
          }));
          continue;
        }

        const { id, file } = next;
        updateTransfer(id, (item) => ({ ...item, status: "transferring" }));

        try {
          const meta: Message = {
            type: "meta",
            id,
            name: file.name,
            size: file.size,
            mime: file.type || "application/octet-stream",
          };
          for (const c of activeConns) safeSend(c, meta);

          let offset = 0;
          while (offset < file.size) {
            await waitForAllBuffers(activeConns);
            const slice = file.slice(offset, offset + CHUNK_SIZE);
            const buffer = await slice.arrayBuffer();
            const chunkMsg: Message = { type: "chunk", id, data: buffer };
            for (const c of activeConns) {
              if (c.open) safeSend(c, chunkMsg);
            }
            offset += buffer.byteLength;
            updateTransfer(id, (item) => ({
              ...item,
              bytesHandled: Math.min(offset, file.size),
            }));
          }

          await waitForAllBuffers(activeConns);
          const doneMsg: Message = { type: "done", id };
          for (const c of activeConns) {
            if (c.open) safeSend(c, doneMsg);
          }

          updateTransfer(id, (item) => ({
            ...item,
            status: "done",
            bytesHandled: file.size,
          }));
        } catch {
          updateTransfer(id, (item) => ({
            ...item,
            status: "error",
            error: "Broadcast failed",
          }));
        }
      }
    } finally {
      isSendingRef.current = false;
    }
  }, [safeSend, updateTransfer, waitForAllBuffers]);

  const sendBroadcastFiles = useCallback(
    (files: File[]) => {
      if (listenerConnsRef.current.size === 0) {
        toast.error("Wait for at least one device to join the broadcast.");
        return;
      }
      const valid: QueuedFile[] = [];
      for (const file of files) {
        if (file.size > MAX_FILE_SIZE) {
          toast.error(`"${file.name}" exceeds the 100 MB limit.`);
          continue;
        }
        const id = generateId();
        valid.push({ id, file });
        setTransfers((prev) => [
          {
            id,
            name: file.name,
            size: file.size,
            mime: file.type || "application/octet-stream",
            direction: "send",
            status: "queued",
            bytesHandled: 0,
          },
          ...prev,
        ]);
      }
      if (valid.length > 0) {
        sendQueueRef.current.push(...valid);
        void processBroadcastQueue();
      }
    },
    [processBroadcastQueue]
  );

  const resetBroadcast = useCallback(() => {
    setSessionKey((k) => k + 1);
  }, []);

  const clearCompletedTransfers = useCallback(() => {
    setTransfers((prev) => {
      const remaining: TransferItem[] = [];
      for (const item of prev) {
        if (item.status === "done" || item.status === "error") {
          if (item.blobUrl) {
            URL.revokeObjectURL(item.blobUrl);
            blobUrlsRef.current = blobUrlsRef.current.filter((u) => u !== item.blobUrl);
          }
        } else {
          remaining.push(item);
        }
      }
      return remaining;
    });
  }, []);

  return {
    role,
    broadcastCode,
    listeners,
    pendingRequest: pendingRequests[0] ?? null,
    listenerStatus,
    targetCode,
    roomPeers,
    errorMessage,
    transfers,
    joinBroadcast,
    allowListener,
    declineListener,
    kickListener,
    sendBroadcastFiles,
    clearCompletedTransfers,
    resetBroadcast,
  };
}
