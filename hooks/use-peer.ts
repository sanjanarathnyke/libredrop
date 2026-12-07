"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type Peer from "peerjs";
import type { DataConnection } from "peerjs";
import { toast } from "sonner";
import {
  CHUNK_SIZE,
  MAX_BUFFERED_AMOUNT,
  MAX_FILE_SIZE,
  codeToPeerId,
  generateShortCode,
  isProtocolMessage,
  normalizeDisplayCode,
  peerIdToCode,
  type Message,
  type PeerStatus,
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

async function loadIceConfig(): Promise<{
  iceServers: RTCIceServer[];
  hasTurn: boolean;
}> {
  try {
    const res = await fetch("/api/ice", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as {
        iceServers?: RTCIceServer[];
        hasTurn?: boolean;
      };
      if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
        return {
          iceServers: data.iceServers,
          hasTurn: Boolean(data.hasTurn),
        };
      }
    }
  } catch {
    // Fallback to built-in STUN + PeerJS TURN servers
  }
  return { iceServers: FALLBACK_ICE_SERVERS, hasTurn: true };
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

export function usePeer(initialTargetCode: string | null) {
  const [activeTargetCode, setActiveTargetCode] = useState<string | null>(initialTargetCode);
  const [status, setStatus] = useState<PeerStatus>(
    initialTargetCode ? "connecting" : "waiting"
  );
  const [channelReady, setChannelReady] = useState(false);
  const [peerId, setPeerId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transfers, setTransfers] = useState<TransferItem[]>([]);
  const [sessionKey, setSessionKey] = useState(0);

  const peerRef = useRef<Peer | null>(null);
  const activeConnRef = useRef<DataConnection | null>(null);
  const pendingConnRef = useRef<DataConnection | null>(null);
  const targetPeerIdRef = useRef<string | null>(
    initialTargetCode ? codeToPeerId(initialTargetCode) : null
  );
  const unavailableRetriedRef = useRef(false);
  const acceptedRef = useRef(false);
  const hostApprovedRef = useRef(false);
  const helloTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const connectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const cleanupBlobs = useCallback(() => {
    for (const url of blobUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    blobUrlsRef.current = [];
  }, []);

  const updateTransfer = useCallback(
    (id: string, updater: (item: TransferItem) => TransferItem) => {
      setTransfers((prev) => prev.map((item) => (item.id === id ? updater(item) : item)));
    },
    []
  );

  const failActiveTransfers = useCallback((reason: string) => {
    setTransfers((prev) =>
      prev.map((item) =>
        item.status === "queued" || item.status === "transferring"
          ? { ...item, status: "error", error: reason }
          : item
      )
    );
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

  const completeHostAccept = useCallback(
    (conn: DataConnection) => {
      if (activeConnRef.current !== conn || !conn.open) return;
      clearTimers();
      safeSend(conn, { type: "accept" });
      if (!acceptedRef.current) {
        acceptedRef.current = true;
        setChannelReady(true);
        setStatus("connected");
        toast.success("Connected! Ready to share files.");
      }
    },
    [clearTimers, safeSend]
  );

  const handleIncomingData = useCallback(
    (conn: DataConnection, raw: unknown) => {
      if (!isProtocolMessage(raw)) return;

      if (raw.type === "hello") {
        if (conn === activeConnRef.current && hostApprovedRef.current) {
          completeHostAccept(conn);
        }
        return;
      }

      if (raw.type === "accept") {
        if (conn !== activeConnRef.current) return;
        clearTimers();
        if (!acceptedRef.current) {
          acceptedRef.current = true;
          setChannelReady(true);
          setStatus("connected");
          toast.success("Connected! Ready to share files.");
        }
        return;
      }

      if (raw.type === "reject") {
        if (conn !== activeConnRef.current) return;
        clearTimers();
        acceptedRef.current = false;
        hostApprovedRef.current = false;
        conn.close();
        activeConnRef.current = null;
        setErrorMessage("Connection was declined by the other device.");
        setStatus("error");
        toast.error("Connection declined.");
        return;
      }

      if (!acceptedRef.current || conn !== activeConnRef.current) return;

      if (raw.type === "meta") {
        if (raw.size > MAX_FILE_SIZE) {
          toast.error(`Rejected "${raw.name}": exceeds 100 MB limit.`);
          setTransfers((prev) => [
            {
              id: raw.id,
              name: raw.name,
              size: raw.size,
              mime: raw.mime,
              direction: "receive",
              status: "error",
              bytesHandled: 0,
              error: "Exceeds 100 MB limit",
            },
            ...prev,
          ]);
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

        if (buf.receivedBytes + ab.byteLength > MAX_FILE_SIZE) {
          incomingRef.current.delete(raw.id);
          updateTransfer(raw.id, (item) => ({
            ...item,
            status: "error",
            error: "Exceeds 100 MB limit",
          }));
          toast.error(`Transfer failed for "${buf.name}": exceeds 100 MB limit.`);
          return;
        }

        buf.chunks.push(ab);
        buf.receivedBytes += ab.byteLength;
        const handled = Math.min(buf.receivedBytes, buf.size);
        updateTransfer(raw.id, (item) => ({
          ...item,
          bytesHandled: handled,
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
    [clearTimers, completeHostAccept, updateTransfer]
  );

  const wireConnectionEvents = useCallback(
    (conn: DataConnection, role: "host" | "guest") => {
      conn.on("data", (data) => handleIncomingData(conn, data));

      conn.on("open", () => {
        if (conn !== activeConnRef.current && conn !== pendingConnRef.current) return;
        setChannelReady(true);

        if (role === "guest") {
          if (connectTimeoutRef.current) {
            clearTimeout(connectTimeoutRef.current);
            connectTimeoutRef.current = null;
          }
          const sendHello = () => {
            if (!conn.open || acceptedRef.current) return;
            safeSend(conn, { type: "hello" });
          };
          sendHello();
          if (helloTimerRef.current) clearInterval(helloTimerRef.current);
          helloTimerRef.current = setInterval(sendHello, 1200);
        } else if (role === "host" && hostApprovedRef.current) {
          completeHostAccept(conn);
        }
      });

      conn.on("iceStateChanged", (state) => {
        if (conn !== activeConnRef.current && conn !== pendingConnRef.current) return;
        if (state === "failed") {
          clearTimers();
          pendingConnRef.current = null;
          activeConnRef.current = null;
          acceptedRef.current = false;
          hostApprovedRef.current = false;
          setChannelReady(false);
          failActiveTransfers("Network connection failed");
          setErrorMessage(
            "WebRTC data channel could not connect across these networks. If a strict mobile firewall blocked UDP/3478, add Cloudflare TURN (turns:443) in .env.local (see .env.example)."
          );
          setStatus("error");
          toast.error("Connection failed across network firewall.");
        }
      });

      conn.on("close", () => {
        if (pendingConnRef.current === conn) {
          pendingConnRef.current = null;
          setChannelReady(false);
          setStatus("waiting");
          return;
        }
        if (activeConnRef.current === conn) {
          clearTimers();
          activeConnRef.current = null;
          const wasAccepted = acceptedRef.current;
          acceptedRef.current = false;
          hostApprovedRef.current = false;
          setChannelReady(false);
          sendQueueRef.current = [];
          isSendingRef.current = false;
          incomingRef.current.clear();
          failActiveTransfers("Connection closed");
          if (wasAccepted) {
            setStatus("disconnected");
          } else {
            setStatus((prev) => (prev === "error" ? prev : "disconnected"));
          }
        }
      });

      conn.on("error", (err) => {
        // Ignore transient not-open-yet warnings
        if (err && "type" in err && err.type === "not-open-yet") return;
        if (activeConnRef.current === conn || pendingConnRef.current === conn) {
          clearTimers();
          pendingConnRef.current = null;
          activeConnRef.current = null;
          acceptedRef.current = false;
          hostApprovedRef.current = false;
          setChannelReady(false);
          sendQueueRef.current = [];
          isSendingRef.current = false;
          incomingRef.current.clear();
          failActiveTransfers("Transfer failed");
          setErrorMessage(err?.message || "Connection error.");
          setStatus("error");
          toast.error("Connection failed.");
        }
      });
    },
    [clearTimers, completeHostAccept, failActiveTransfers, handleIncomingData, safeSend]
  );

  const dialTargetPeer = useCallback(
    (peer: Peer, targetPeerId: string) => {
      clearTimers();
      activeConnRef.current?.close();
      activeConnRef.current = null;
      acceptedRef.current = false;
      setChannelReady(false);
      setErrorMessage(null);
      setStatus("connecting");

      if (targetPeerId === peer.id) {
        setErrorMessage("That is this device's own Share ID. Enter it on the other device.");
        setStatus("error");
        return;
      }

      if (peer.disconnected && !peer.destroyed) {
        peer.reconnect();
      }

      const conn = peer.connect(targetPeerId, { reliable: true });
      activeConnRef.current = conn;
      wireConnectionEvents(conn, "guest");

      connectTimeoutRef.current = setTimeout(() => {
        if (!conn.open && !acceptedRef.current && activeConnRef.current === conn) {
          conn.close();
          activeConnRef.current = null;
          setErrorMessage(
            "Timed out connecting to the other device. Make sure their page is open and try again."
          );
          setStatus("error");
        }
      }, CONNECT_TIMEOUT_MS);
    },
    [clearTimers, wireConnectionEvents]
  );

  // Sync URL prop changes (e.g. direct navigation to /?to=CODE or /CODE)
  useEffect(() => {
    setActiveTargetCode(initialTargetCode);
    targetPeerIdRef.current = initialTargetCode ? codeToPeerId(initialTargetCode) : null;
  }, [initialTargetCode]);

  useEffect(() => {
    let cancelled = false;
    let idRetries = 0;

    clearTimers();
    setPeerId(null);
    setChannelReady(false);
    setErrorMessage(null);
    const initialTarget = targetPeerIdRef.current;
    setStatus(initialTarget ? "connecting" : "waiting");
    setTransfers([]);
    cleanupBlobs();
    unavailableRetriedRef.current = false;
    acceptedRef.current = false;
    hostApprovedRef.current = false;
    activeConnRef.current = null;
    pendingConnRef.current = null;
    incomingRef.current.clear();
    sendQueueRef.current = [];
    isSendingRef.current = false;

    async function startPeer() {
      const [{ default: PeerCtor }, iceConfig] = await Promise.all([
        import("peerjs"),
        loadIceConfig(),
      ]);
      if (cancelled) return;

      const peerOptions = {
        pingInterval: 5000,
        config: {
          iceServers: iceConfig.iceServers,
          sdpSemantics: "unified-plan",
          iceCandidatePoolSize: 10,
        },
      };

      // Always give every device a short 6-character ID so it can either share or join immediately
      const customId = codeToPeerId(generateShortCode());
      const peer = new PeerCtor(customId, peerOptions);
      peerRef.current = peer;

      peer.on("open", (id) => {
        if (cancelled) return;
        setPeerId(id);

        const target = targetPeerIdRef.current;
        if (target && !activeConnRef.current && !acceptedRef.current) {
          dialTargetPeer(peer, target);
        } else if (!target && !activeConnRef.current && !pendingConnRef.current) {
          setStatus("waiting");
        }
      });

      peer.on("disconnected", () => {
        if (cancelled || peer.destroyed) return;
        // Keep the signaling WebSocket alive so our 6-char Share ID stays reachable!
        setTimeout(() => {
          if (!cancelled && !peer.destroyed && peer.disconnected) {
            try {
              peer.reconnect();
            } catch {
              // Ignore reconnect error
            }
          }
        }, 800);
      });

      peer.on("connection", (conn) => {
        if (cancelled) return;

        // Allow one active peer only; reject if already joining/connected
        if (targetPeerIdRef.current || activeConnRef.current || pendingConnRef.current) {
          conn.on("open", () => {
            safeSend(conn, { type: "reject" });
            setTimeout(() => conn.close(), 150);
          });
          return;
        }

        pendingConnRef.current = conn;
        setChannelReady(conn.open);
        wireConnectionEvents(conn, "host");
        setStatus("request");
      });

      peer.on("error", (err) => {
        if (cancelled) return;

        if (err.type === "unavailable-id" && idRetries < 4) {
          idRetries += 1;
          peer.destroy();
          void startPeer();
          return;
        }

        // Auto-recover from transient signaling server WebSocket drops while waiting
        if (
          (err.type === "network" || err.type === "disconnected" || err.type === "socket-error") &&
          !acceptedRef.current &&
          !targetPeerIdRef.current
        ) {
          if (!peer.destroyed && peer.disconnected) {
            setTimeout(() => {
              if (!cancelled && !peer.destroyed && peer.disconnected) {
                try {
                  peer.reconnect();
                } catch {
                  // Ignore
                }
              }
            }, 1000);
          }
          return;
        }

        // Retry once on peer-unavailable in case sender's signaling socket just reconnected
        if (
          err.type === "peer-unavailable" &&
          targetPeerIdRef.current &&
          !unavailableRetriedRef.current
        ) {
          unavailableRetriedRef.current = true;
          const retryTarget = targetPeerIdRef.current;
          retryTimerRef.current = setTimeout(() => {
            if (!cancelled && peerRef.current && !peerRef.current.destroyed && retryTarget) {
              dialTargetPeer(peerRef.current, retryTarget);
            }
          }, 1500);
          return;
        }

        clearTimers();
        const displayCode = activeTargetCode ? normalizeDisplayCode(activeTargetCode) : "";
        const msg =
          err.type === "peer-unavailable"
            ? `Share ID "${displayCode}" was not found or the other device closed the page. Check the 6-character ID and make sure their page is open.`
            : err.message || "Could not connect to signaling server.";
        setErrorMessage(msg);
        setStatus("error");
        toast.error(msg);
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
      acceptedRef.current = false;
      hostApprovedRef.current = false;
      sendQueueRef.current = [];
      isSendingRef.current = false;
      incomingRef.current.clear();
      pendingConnRef.current?.close();
      pendingConnRef.current = null;
      activeConnRef.current?.close();
      activeConnRef.current = null;
      peerRef.current?.destroy();
      peerRef.current = null;
      cleanupBlobs();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey]);

  const connectToCode = useCallback(
    (rawCode: string) => {
      const normalized = normalizeDisplayCode(rawCode);
      const targetId = codeToPeerId(normalized);
      if (!targetId) return;

      unavailableRetriedRef.current = false;
      targetPeerIdRef.current = targetId;
      setActiveTargetCode(normalized);

      const peer = peerRef.current;
      if (peer && !peer.destroyed && peer.open) {
        dialTargetPeer(peer, targetId);
      } else if (peer && !peer.destroyed && peer.disconnected) {
        setStatus("connecting");
        peer.reconnect();
      } else {
        setStatus("connecting");
        setSessionKey((k) => k + 1);
      }
    },
    [dialTargetPeer]
  );

  const acceptConnection = useCallback(() => {
    const conn = pendingConnRef.current;
    if (!conn) return;
    pendingConnRef.current = null;
    activeConnRef.current = conn;
    hostApprovedRef.current = true;

    if (conn.open) {
      completeHostAccept(conn);
    } else {
      setStatus("connecting");
      connectTimeoutRef.current = setTimeout(() => {
        if (!acceptedRef.current && activeConnRef.current === conn) {
          conn.close();
          activeConnRef.current = null;
          hostApprovedRef.current = false;
          setErrorMessage(
            "Timed out establishing connection after accepting. Please try again."
          );
          setStatus("error");
        }
      }, CONNECT_TIMEOUT_MS);
    }
  }, [completeHostAccept]);

  const rejectConnection = useCallback(() => {
    const conn = pendingConnRef.current;
    pendingConnRef.current = null;
    hostApprovedRef.current = false;
    setChannelReady(false);
    setStatus("waiting");

    if (!conn) return;

    const sendReject = () => {
      safeSend(conn, { type: "reject" });
      setTimeout(() => conn.close(), 150);
    };

    if (conn.open) {
      sendReject();
    } else {
      conn.once("open", sendReject);
      setTimeout(() => conn.close(), 2000);
    }
  }, [safeSend]);

  const waitForBufferDrain = useCallback(async (conn: DataConnection) => {
    const dc = conn.dataChannel;
    if (!dc) return;
    while (dc.bufferedAmount > MAX_BUFFERED_AMOUNT) {
      if (!conn.open || !acceptedRef.current) {
        throw new Error("Connection closed");
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }, []);

  const processSendQueue = useCallback(async () => {
    if (isSendingRef.current) return;
    isSendingRef.current = true;

    try {
      while (sendQueueRef.current.length > 0) {
        const next = sendQueueRef.current.shift();
        if (!next) break;

        const conn = activeConnRef.current;
        if (!conn || !conn.open || !acceptedRef.current) {
          updateTransfer(next.id, (item) => ({
            ...item,
            status: "error",
            error: "Not connected",
          }));
          continue;
        }

        const { id, file } = next;
        updateTransfer(id, (item) => ({ ...item, status: "transferring" }));

        try {
          if (
            !safeSend(conn, {
              type: "meta",
              id,
              name: file.name,
              size: file.size,
              mime: file.type || "application/octet-stream",
            })
          ) {
            throw new Error("Connection closed");
          }

          let offset = 0;
          while (offset < file.size) {
            if (!conn.open || !acceptedRef.current) {
              throw new Error("Connection closed");
            }
            await waitForBufferDrain(conn);

            const slice = file.slice(offset, offset + CHUNK_SIZE);
            const buffer = await slice.arrayBuffer();
            if (
              !safeSend(conn, {
                type: "chunk",
                id,
                data: buffer,
              })
            ) {
              throw new Error("Connection closed");
            }

            offset += buffer.byteLength;
            const queued = Math.min(offset, file.size);
            updateTransfer(id, (item) => ({
              ...item,
              bytesHandled: queued,
            }));
          }

          await waitForBufferDrain(conn);
          if (!safeSend(conn, { type: "done", id })) {
            throw new Error("Connection closed");
          }

          updateTransfer(id, (item) => ({
            ...item,
            status: "done",
            bytesHandled: file.size,
          }));
        } catch (err) {
          const message = err instanceof Error ? err.message : "Transfer failed";
          updateTransfer(id, (item) => ({
            ...item,
            status: "error",
            error: message,
          }));
          toast.error(`Failed to send "${file.name}"`);
        }
      }
    } finally {
      isSendingRef.current = false;
    }
  }, [safeSend, updateTransfer, waitForBufferDrain]);

  const sendFiles = useCallback(
    (files: File[]) => {
      if (!activeConnRef.current || !acceptedRef.current) {
        toast.error("Not connected to a peer.");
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
        void processSendQueue();
      }
    },
    [processSendQueue]
  );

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

  const disconnect = useCallback(() => {
    clearTimers();
    activeConnRef.current?.close();
    activeConnRef.current = null;
    acceptedRef.current = false;
    hostApprovedRef.current = false;
    setChannelReady(false);
    setStatus("disconnected");
  }, [clearTimers]);

  const resetSession = useCallback(() => {
    clearTimers();
    activeConnRef.current?.close();
    activeConnRef.current = null;
    pendingConnRef.current?.close();
    pendingConnRef.current = null;
    acceptedRef.current = false;
    hostApprovedRef.current = false;
    unavailableRetriedRef.current = false;
    targetPeerIdRef.current = null;
    setActiveTargetCode(null);
    setErrorMessage(null);
    setChannelReady(false);

    if (peerRef.current && !peerRef.current.destroyed && peerRef.current.open) {
      setStatus("waiting");
    } else {
      setSessionKey((k) => k + 1);
    }
  }, [clearTimers]);

  return {
    status,
    channelReady,
    peerId,
    shareCode: peerIdToCode(peerId),
    activeTargetCode,
    errorMessage,
    transfers,
    connectToCode,
    acceptConnection,
    rejectConnection,
    sendFiles,
    clearCompletedTransfers,
    disconnect,
    resetSession,
  };
}
