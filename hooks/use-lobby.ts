"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type Peer from "peerjs";
import type { DataConnection } from "peerjs";
import { toast } from "sonner";
import {
  CHUNK_SIZE,
  MAX_BUFFERED_AMOUNT,
  MAX_FILE_SIZE,
  generateShortCode,
  isLobbyPeerId,
  isProtocolMessage,
  isValidLobbyCode,
  lobbyCodeToPeerId,
  normalizeLobbyCode,
  peerIdToLobbyCode,
  type LobbyMemberInfo,
  type Message,
  type TransferItem,
} from "@/lib/protocol";
import {
  MAX_LOBBY_MEMBERS,
  sanitizeLobbyName,
  sanitizeLobbyText,
} from "@/lib/lobby";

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
const TEXT_RATE_WINDOW_MS = 5_000;
const TEXT_RATE_MAX = 5;

export type LobbyRole = "host" | "member";
export type LobbyStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

export interface LobbyMember {
  peerId: string;
  code: string;
  name: string;
  isHost: boolean;
}

export type LobbyEventKind = "joined" | "left" | "removed" | "text";

export interface LobbyEvent {
  id: string;
  kind: LobbyEventKind;
  code?: string;
  name?: string;
  text?: string;
  at: number;
}

interface PendingJoin {
  peerId: string;
  code: string;
  name: string;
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
  targets: string[];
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
    return data.buffer.slice(
      data.byteOffset,
      data.byteOffset + data.byteLength
    ) as ArrayBuffer;
  }
  return null;
}

export function useLobby() {
  const [role, setRole] = useState<LobbyRole>("host");
  const [selfCode, setSelfCode] = useState<string | null>(null);
  const [selfPeerId, setSelfPeerId] = useState<string | null>(null);
  const [targetCode, setTargetCode] = useState<string | null>(null);
  const [myName, setMyNameState] = useState("Host");
  const [members, setMembers] = useState<LobbyMember[]>([]);
  const [pendingRequests, setPendingRequests] = useState<PendingJoin[]>([]);
  const [status, setStatus] = useState<LobbyStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transfers, setTransfers] = useState<TransferItem[]>([]);
  const [events, setEvents] = useState<LobbyEvent[]>([]);
  const [mutedCodes, setMutedCodes] = useState<string[]>([]);
  const [sessionKey, setSessionKey] = useState(0);

  const peerRef = useRef<Peer | null>(null);
  const hostConnRef = useRef<DataConnection | null>(null);
  const connsRef = useRef<Map<string, DataConnection>>(new Map());
  const approvedRef = useRef<Set<string>>(new Set());
  const blockedRef = useRef<Set<string>>(new Set());
  const mutedRef = useRef<Set<string>>(new Set());
  const pendingRef = useRef<Map<string, PendingJoin>>(new Map());
  const membersRef = useRef<LobbyMember[]>([]);
  const rosterRef = useRef<LobbyMember[]>([]);
  const roleRef = useRef<LobbyRole>("host");
  const selfCodeRef = useRef<string | null>(null);
  const selfPeerIdRef = useRef<string | null>(null);
  const nameRef = useRef("Host");
  const targetCodeRef = useRef<string | null>(null);
  const statusRef = useRef<LobbyStatus>("idle");
  const hasRosterRef = useRef(false);
  const seenTextRef = useRef<Set<string>>(new Set());
  const textRateRef = useRef<Map<string, number[]>>(new Map());
  const helloTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const connectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const incomingRef = useRef<Map<string, IncomingBuffer>>(new Map());
  const queueRef = useRef<QueuedFile[]>([]);
  const isSendingRef = useRef(false);
  const blobUrlsRef = useRef<string[]>([]);
  const handleDataRef = useRef<(conn: DataConnection, raw: unknown) => void>(
    () => {}
  );
  const handleConnClosedRef = useRef<(conn: DataConnection) => void>(() => {});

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
      setTransfers((prev) =>
        prev.map((item) => (item.id === id ? updater(item) : item))
      );
    },
    []
  );

  const pushEvent = useCallback((event: Omit<LobbyEvent, "id" | "at">) => {
    setEvents((prev) => [
      ...prev.slice(-99),
      { ...event, id: generateId(), at: Date.now() },
    ]);
  }, []);

  const registerConn = useCallback((conn: DataConnection) => {
    const existing = connsRef.current.get(conn.peer);
    if (existing && existing !== conn) {
      try {
        conn.close();
      } catch {
        // Ignore
      }
      return false;
    }
    connsRef.current.set(conn.peer, conn);
    return true;
  }, []);

  const buildRoster = useCallback((): LobbyMember[] => {
    if (roleRef.current !== "host") return rosterRef.current;
    const code = selfCodeRef.current;
    if (!code) return [];
    return [
      {
        peerId: selfPeerIdRef.current ?? "",
        code,
        name: sanitizeLobbyName(nameRef.current, true),
        isHost: true,
      },
      ...membersRef.current.map((member) => ({ ...member })),
    ];
  }, []);

  const sendRosterTo = useCallback(
    (conn?: DataConnection) => {
      const roster = buildRoster();
      if (roster.length === 0) return;
      const msg: Message = {
        type: "lobby-roster",
        host: selfCodeRef.current ?? "",
        members: roster.map(({ code, name, isHost }) => ({
          code,
          name,
          isHost,
        })),
      };
      if (conn) {
        safeSend(conn, msg);
        return;
      }
      for (const c of connsRef.current.values()) {
        safeSend(c, msg);
      }
    },
    [buildRoster, safeSend]
  );

  const isAllowedSender = useCallback((conn: DataConnection): boolean => {
    if (roleRef.current === "host") {
      return approvedRef.current.has(conn.peer);
    }
    if (conn === hostConnRef.current) return true;
    return rosterRef.current.some(
      (member) => member.peerId === conn.peer && !member.isHost
    );
  }, []);

  const allowTextRate = useCallback((peerId: string): boolean => {
    const now = Date.now();
    const stamps = (textRateRef.current.get(peerId) ?? []).filter(
      (stamp) => now - stamp < TEXT_RATE_WINDOW_MS
    );
    if (stamps.length >= TEXT_RATE_MAX) return false;
    stamps.push(now);
    textRateRef.current.set(peerId, stamps);
    return true;
  }, []);

  const dialMember = useCallback(
    (member: LobbyMember) => {
      const peer = peerRef.current;
      if (!peer || peer.destroyed || !member.peerId) return;

      let conn: DataConnection;
      try {
        conn = peer.connect(member.peerId, { reliable: true });
      } catch {
        return;
      }

      conn.on("open", () => {
        registerConn(conn);
      });
      conn.on("data", (raw) => handleDataRef.current(conn, raw));
      conn.on("close", () => {
        if (connsRef.current.get(member.peerId) === conn) {
          connsRef.current.delete(member.peerId);
        }
      });
      conn.on("error", () => {
        if (connsRef.current.get(member.peerId) === conn) {
          connsRef.current.delete(member.peerId);
        }
      });
    },
    [registerConn]
  );

  const ensureMesh = useCallback(
    (roster: LobbyMember[]) => {
      if (roleRef.current !== "member") return;
      const self = selfCodeRef.current;
      const peer = peerRef.current;
      if (!self || !peer || peer.destroyed) return;

      const wanted = new Map<string, LobbyMember>();
      for (const member of roster) {
        if (!member.isHost && member.code !== self) {
          wanted.set(member.peerId, member);
        }
      }

      for (const [peerId, conn] of connsRef.current) {
        if (peerId === hostConnRef.current?.peer) continue;
        if (!wanted.has(peerId)) {
          try {
            conn.close();
          } catch {
            // Ignore
          }
          connsRef.current.delete(peerId);
        }
      }

      for (const [peerId, member] of wanted) {
        if (connsRef.current.has(peerId)) continue;
        // Both sides see the same roster: only the smaller code dials.
        if (self.localeCompare(member.code) < 0) {
          dialMember(member);
        }
      }
    },
    [dialMember]
  );

  const applyRoster = useCallback(
    (hostCodeRaw: string, membersRaw: unknown) => {
      const hostCode = normalizeLobbyCode(hostCodeRaw);
      if (!isValidLobbyCode(hostCode) || !Array.isArray(membersRaw)) return;

      const next: LobbyMember[] = [];
      const seen = new Set<string>();
      for (const item of membersRaw) {
        if (!item || typeof item !== "object") continue;
        const info = item as Partial<LobbyMemberInfo>;
        const code = normalizeLobbyCode(
          typeof info.code === "string" ? info.code : ""
        );
        if (!isValidLobbyCode(code) || seen.has(code)) continue;
        seen.add(code);
        next.push({
          peerId: lobbyCodeToPeerId(code),
          code,
          name: sanitizeLobbyName(info.name),
          isHost: code === hostCode,
        });
        if (next.length > MAX_LOBBY_MEMBERS + 1) break;
      }
      if (!next.some((member) => member.isHost)) return;

      const prev = rosterRef.current;
      const prevCodes = new Set(prev.map((member) => member.code));
      const nextCodes = new Set(next.map((member) => member.code));
      const self = selfCodeRef.current;

      if (hasRosterRef.current) {
        for (const member of next) {
          if (member.code !== self && !prevCodes.has(member.code)) {
            pushEvent({
              kind: "joined",
              code: member.code,
              name: member.name,
            });
          }
        }
        for (const member of prev) {
          if (member.code !== self && !nextCodes.has(member.code)) {
            pushEvent({
              kind: "left",
              code: member.code,
              name: member.name,
            });
          }
        }
      } else {
        hasRosterRef.current = true;
      }

      rosterRef.current = next;
      setMembers(next);

      if (self && !nextCodes.has(self)) {
        statusRef.current = "error";
        setStatus("error");
        setErrorMessage("You were removed from the lobby.");
        return;
      }

      ensureMesh(next);
    },
    [ensureMesh, pushEvent]
  );

  const handleIncomingText = useCallback(
    (conn: DataConnection, raw: Extract<Message, { type: "lobby-text" }>) => {
      const id = typeof raw.id === "string" ? raw.id : "";
      if (!id || seenTextRef.current.has(id)) return;
      const text = sanitizeLobbyText(raw.text);
      if (!text) return;
      if (!allowTextRate(conn.peer)) return;

      seenTextRef.current.add(id);
      if (seenTextRef.current.size > 1000) seenTextRef.current.clear();

      const code = peerIdToLobbyCode(conn.peer) ?? "";
      if (mutedRef.current.has(code)) return;
      const member = rosterRef.current.find((m) => m.code === code);
      pushEvent({
        kind: "text",
        code,
        name: member?.name ?? "Guest",
        text,
      });
    },
    [allowTextRate, pushEvent]
  );

  const handleHello = useCallback(
    (conn: DataConnection, rawName: unknown) => {
      if (roleRef.current !== "host") return;
      const name = sanitizeLobbyName(rawName);
      const joiningCode = peerIdToLobbyCode(conn.peer) ?? "";

      if (joiningCode && blockedRef.current.has(joiningCode)) {
        safeSend(conn, { type: "reject" });
        setTimeout(() => {
          try {
            conn.close();
          } catch {
            // Ignore
          }
        }, 150);
        return;
      }

      if (approvedRef.current.has(conn.peer)) {
        registerConn(conn);
        safeSend(conn, { type: "accept" });
        sendRosterTo(conn);
        return;
      }

      const existing = pendingRef.current.get(conn.peer);
      if (existing) {
        existing.name = name;
        setPendingRequests((prev) =>
          prev.map((pending) =>
            pending.peerId === conn.peer ? { ...pending, name } : pending
          )
        );
        return;
      }

      if (membersRef.current.length >= MAX_LOBBY_MEMBERS) {
        safeSend(conn, { type: "lobby-full" });
        setTimeout(() => {
          try {
            conn.close();
          } catch {
            // Ignore
          }
        }, 200);
        return;
      }

      const pending: PendingJoin = {
        peerId: conn.peer,
        code: peerIdToLobbyCode(conn.peer) ?? "",
        name,
        conn,
      };
      pendingRef.current.set(conn.peer, pending);
      setPendingRequests((prev) => [
        ...prev.filter((item) => item.peerId !== conn.peer),
        pending,
      ]);
    },
    [registerConn, safeSend, sendRosterTo]
  );

  const handleData = useCallback(
    (conn: DataConnection, raw: unknown) => {
      if (!isProtocolMessage(raw)) return;
      const fromHostConn = conn === hostConnRef.current;
      const senderCode = peerIdToLobbyCode(conn.peer) ?? "";

      if (raw.type === "lobby-hello") {
        handleHello(conn, raw.name);
        return;
      }

      if (raw.type === "accept") {
        if (!fromHostConn) return;
        clearTimers();
        statusRef.current = "connected";
        setStatus("connected");
        setErrorMessage(null);
        toast.success(`Joined the lobby as ${sanitizeLobbyName(nameRef.current)}.`);
        return;
      }

      if (raw.type === "reject") {
        if (!fromHostConn) return;
        clearTimers();
        statusRef.current = "error";
        setStatus("error");
        setErrorMessage("The host declined your request to join.");
        try {
          conn.close();
        } catch {
          // Ignore
        }
        return;
      }

      if (raw.type === "lobby-full") {
        if (!fromHostConn) return;
        clearTimers();
        statusRef.current = "error";
        setStatus("error");
        setErrorMessage(`This lobby is full (${MAX_LOBBY_MEMBERS} members max).`);
        try {
          conn.close();
        } catch {
          // Ignore
        }
        return;
      }

      if (raw.type === "lobby-kicked") {
        if (!fromHostConn) return;
        statusRef.current = "error";
        setStatus("error");
        setErrorMessage("You were removed from the lobby by the host.");
        return;
      }

      if (raw.type === "lobby-ended") {
        if (!fromHostConn) return;
        statusRef.current = "disconnected";
        setStatus("disconnected");
        setErrorMessage("The host ended the lobby.");
        return;
      }

      if (raw.type === "lobby-roster") {
        if (!fromHostConn) return;
        if (typeof raw.host === "string") {
          applyRoster(raw.host, raw.members);
        }
        return;
      }

      if (!isAllowedSender(conn)) return;

      if (raw.type === "lobby-text") {
        handleIncomingText(conn, raw);
        return;
      }

      if (raw.type === "meta") {
        if (
          typeof raw.id !== "string" ||
          typeof raw.name !== "string" ||
          typeof raw.size !== "number" ||
          typeof raw.mime !== "string" ||
          !Number.isFinite(raw.size) ||
          raw.size < 0
        ) {
          return;
        }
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
            name: raw.name.slice(0, 200),
            size: raw.size,
            mime: raw.mime,
            direction: "receive",
            status: "transferring",
            bytesHandled: 0,
            peerCode: senderCode,
          },
          ...prev,
        ]);
        return;
      }

      if (raw.type === "chunk") {
        const buffer = incomingRef.current.get(raw.id);
        if (!buffer) return;
        const chunk = toArrayBuffer(raw.data);
        if (!chunk) return;
        buffer.chunks.push(chunk);
        buffer.receivedBytes += chunk.byteLength;
        updateTransfer(raw.id, (item) => ({
          ...item,
          bytesHandled: Math.min(buffer.receivedBytes, buffer.size),
        }));
        return;
      }

      if (raw.type === "done") {
        const buffer = incomingRef.current.get(raw.id);
        if (!buffer) return;
        incomingRef.current.delete(raw.id);
        const blob = new Blob(buffer.chunks, {
          type: buffer.mime || "application/octet-stream",
        });
        const blobUrl = URL.createObjectURL(blob);
        blobUrlsRef.current.push(blobUrl);
        updateTransfer(raw.id, (item) => ({
          ...item,
          status: "done",
          bytesHandled: buffer.size,
          blobUrl,
        }));
        const member = rosterRef.current.find((m) => m.code === senderCode);
        toast.success(
          `Received "${buffer.name}" from ${senderCode}@${member?.name ?? "Guest"}`
        );
      }
    },
    [
      applyRoster,
      clearTimers,
      handleHello,
      handleIncomingText,
      isAllowedSender,
      updateTransfer,
    ]
  );

  useEffect(() => {
    handleDataRef.current = handleData;
  }, [handleData]);

  const handleConnClosed = useCallback(
    (conn: DataConnection) => {
      if (roleRef.current === "member") {
        if (conn === hostConnRef.current) {
          clearTimers();
          hostConnRef.current = null;
          for (const meshConn of connsRef.current.values()) {
            try {
              meshConn.close();
            } catch {
              // Ignore
            }
          }
          connsRef.current.clear();
          if (statusRef.current === "error" || statusRef.current === "disconnected") {
            setStatus(statusRef.current);
          } else {
            statusRef.current = "disconnected";
            setStatus("disconnected");
            setErrorMessage("The lobby host left or the connection dropped.");
          }
          return;
        }
        if (connsRef.current.get(conn.peer) === conn) {
          connsRef.current.delete(conn.peer);
        }
        return;
      }

      const wasApproved = approvedRef.current.has(conn.peer);
      approvedRef.current.delete(conn.peer);
      connsRef.current.delete(conn.peer);
      pendingRef.current.delete(conn.peer);
      setPendingRequests((prev) =>
        prev.filter((pending) => pending.peerId !== conn.peer)
      );

      const member = membersRef.current.find(
        (item) => item.peerId === conn.peer
      );
      if (wasApproved && member) {
        membersRef.current = membersRef.current.filter(
          (item) => item.peerId !== conn.peer
        );
        setMembers(membersRef.current);
        pushEvent({ kind: "left", code: member.code, name: member.name });
      }
    },
    [clearTimers, pushEvent]
  );

  useEffect(() => {
    handleConnClosedRef.current = handleConnClosed;
  }, [handleConnClosed]);

  // Host: keep every member's roster in sync with the current lobby.
  useEffect(() => {
    if (role !== "host" || !selfCode) return;
    rosterRef.current = buildRoster();
    sendRosterTo();
  }, [role, selfCode, selfPeerId, myName, members, buildRoster, sendRosterTo]);

  useEffect(() => {
    let cancelled = false;
    let idRetries = 0;
    const connsStore = connsRef.current;

    clearTimers();
    /* eslint-disable react-hooks/set-state-in-effect -- reset local session on (re)start */
    setRole("host");
    setSelfCode(null);
    setSelfPeerId(null);
    setTargetCode(null);
    setMyNameState("Host");
    setMembers([]);
    setPendingRequests([]);
    setStatus("idle");
    setErrorMessage(null);
    setTransfers([]);
    setEvents([]);
    setMutedCodes([]);
    /* eslint-enable react-hooks/set-state-in-effect */

    roleRef.current = "host";
    selfCodeRef.current = null;
    selfPeerIdRef.current = null;
    targetCodeRef.current = null;
    nameRef.current = "Host";
    statusRef.current = "idle";
    membersRef.current = [];
    rosterRef.current = [];
    pendingRef.current.clear();
    approvedRef.current.clear();
    blockedRef.current.clear();
    mutedRef.current.clear();
    connsRef.current.clear();
    incomingRef.current.clear();
    queueRef.current = [];
    isSendingRef.current = false;
    hasRosterRef.current = false;
    seenTextRef.current.clear();
    textRateRef.current.clear();
    hostConnRef.current = null;
    cleanupBlobs();

    async function startPeer() {
      const [{ default: PeerCtor }, iceServers] = await Promise.all([
        import("peerjs"),
        loadIceConfig(),
      ]);
      if (cancelled) return;

      const customId = lobbyCodeToPeerId(generateShortCode());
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
        const code = peerIdToLobbyCode(id) ?? "";
        selfCodeRef.current = code;
        selfPeerIdRef.current = id;
        setSelfCode(code);
        setSelfPeerId(id);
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
        if (!isLobbyPeerId(conn.peer)) {
          try {
            conn.close();
          } catch {
            // Ignore
          }
          return;
        }

        conn.on("data", (raw) => handleDataRef.current(conn, raw));
        conn.on("open", () => {
          if (roleRef.current === "member") {
            registerConn(conn);
          }
        });
        conn.on("close", () => handleConnClosedRef.current(conn));
        conn.on("error", () => {
          if (roleRef.current === "member") {
            if (connsRef.current.get(conn.peer) === conn) {
              connsRef.current.delete(conn.peer);
            }
          }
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
          if (roleRef.current === "member" && targetCodeRef.current) {
            clearTimers();
            statusRef.current = "error";
            setStatus("error");
            setErrorMessage(
              "Lobby not found. Check the Lobby ID and make sure the host's page is open."
            );
            toast.error("Lobby not found.");
          }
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
      for (const conn of connsStore.values()) {
        try {
          conn.close();
        } catch {
          // Ignore
        }
      }
      connsStore.clear();
      hostConnRef.current?.close();
      hostConnRef.current = null;
      peerRef.current?.destroy();
      peerRef.current = null;
      cleanupBlobs();
    };
  }, [sessionKey, clearTimers, cleanupBlobs, registerConn]);

  const joinLobby = useCallback(
    (rawCode: string, rawName: string) => {
      const clean = normalizeLobbyCode(rawCode);
      if (!isValidLobbyCode(clean)) {
        toast.error("Enter a valid 6-character Lobby ID.");
        return;
      }
      if (!rawName.trim()) {
        toast.error("Enter a name to use in the lobby.");
        return;
      }

      const targetPeerId = lobbyCodeToPeerId(clean);
      const peer = peerRef.current;
      if (!peer || peer.destroyed || !peer.open) {
        toast.error(
          "Still connecting to the signaling server. Try again in a moment."
        );
        return;
      }
      if (peer.disconnected) {
        peer.reconnect();
      }
      if (peer.id === targetPeerId) {
        toast.error("That is your own Lobby ID. Share it with others instead.");
        return;
      }

      const name = sanitizeLobbyName(rawName);
      clearTimers();
      hostConnRef.current?.close();
      for (const conn of connsRef.current.values()) {
        try {
          conn.close();
        } catch {
          // Ignore
        }
      }
      connsRef.current.clear();
      approvedRef.current.clear();
      mutedRef.current.clear();
      rosterRef.current = [];
      membersRef.current = [];
      hasRosterRef.current = false;
      incomingRef.current.clear();
      queueRef.current = [];
      cleanupBlobs();
      setMembers([]);
      setEvents([]);
      setMutedCodes([]);
      setTransfers([]);

      roleRef.current = "member";
      setRole("member");
      targetCodeRef.current = clean;
      setTargetCode(clean);
      nameRef.current = name;
      setMyNameState(name);
      statusRef.current = "connecting";
      setStatus("connecting");
      setErrorMessage(null);

      const conn = peer.connect(targetPeerId, { reliable: true });
      hostConnRef.current = conn;

      conn.on("data", (raw) => handleDataRef.current(conn, raw));

      conn.on("open", () => {
        registerConn(conn);
        if (connectTimeoutRef.current) {
          clearTimeout(connectTimeoutRef.current);
          connectTimeoutRef.current = null;
        }
        const sendHello = () => {
          if (!conn.open || statusRef.current !== "connecting") return;
          safeSend(conn, { type: "lobby-hello", name });
        };
        sendHello();
        if (helloTimerRef.current) clearInterval(helloTimerRef.current);
        helloTimerRef.current = setInterval(sendHello, 1200);
      });

      conn.on("close", () => handleConnClosedRef.current(conn));
      conn.on("error", () => {
        if (hostConnRef.current === conn) {
          handleConnClosedRef.current(conn);
        }
      });

      connectTimeoutRef.current = setTimeout(() => {
        if (
          !conn.open &&
          statusRef.current === "connecting" &&
          hostConnRef.current === conn
        ) {
          try {
            conn.close();
          } catch {
            // Ignore
          }
          hostConnRef.current = null;
          statusRef.current = "error";
          setStatus("error");
          setErrorMessage("Timed out reaching the lobby host.");
        }
      }, CONNECT_TIMEOUT_MS);
    },
    [clearTimers, cleanupBlobs, safeSend, registerConn]
  );

  const setMyName = useCallback((value: string) => {
    nameRef.current = value;
    setMyNameState(value);
  }, []);

  const allowJoin = useCallback(
    (peerId: string) => {
      const pending = pendingRef.current.get(peerId);
      if (!pending) return;
      pendingRef.current.delete(peerId);
      setPendingRequests((prev) =>
        prev.filter((item) => item.peerId !== peerId)
      );

      if (membersRef.current.length >= MAX_LOBBY_MEMBERS) {
        safeSend(pending.conn, { type: "lobby-full" });
        setTimeout(() => {
          try {
            pending.conn.close();
          } catch {
            // Ignore
          }
        }, 200);
        return;
      }

      approvedRef.current.add(peerId);
      registerConn(pending.conn);
      const member: LobbyMember = {
        peerId,
        code: pending.code,
        name: pending.name,
        isHost: false,
      };
      membersRef.current = [...membersRef.current, member];
      setMembers(membersRef.current);

      safeSend(pending.conn, { type: "accept" });
      sendRosterTo(pending.conn);
      pushEvent({ kind: "joined", code: member.code, name: member.name });
      toast.success(`${member.code}@${member.name} joined the lobby.`);
    },
    [pushEvent, registerConn, safeSend, sendRosterTo]
  );

  const declineJoin = useCallback(
    (peerId: string) => {
      const pending = pendingRef.current.get(peerId);
      if (!pending) return;
      pendingRef.current.delete(peerId);
      setPendingRequests((prev) =>
        prev.filter((item) => item.peerId !== peerId)
      );
      safeSend(pending.conn, { type: "reject" });
      setTimeout(() => {
        try {
          pending.conn.close();
        } catch {
          // Ignore
        }
      }, 150);
    },
    [safeSend]
  );

  const removeMember = useCallback(
    (peerId: string, block: boolean) => {
      const member = membersRef.current.find((item) => item.peerId === peerId);
      if (!member) return;

      approvedRef.current.delete(peerId);
      if (block) blockedRef.current.add(member.code);
      const conn = connsRef.current.get(peerId);
      if (conn) {
        safeSend(conn, { type: "lobby-kicked" });
        setTimeout(() => {
          try {
            conn.close();
          } catch {
            // Ignore
          }
        }, 150);
        connsRef.current.delete(peerId);
      }

      membersRef.current = membersRef.current.filter(
        (item) => item.peerId !== peerId
      );
      setMembers(membersRef.current);
      pushEvent({ kind: "removed", code: member.code, name: member.name });
      toast.success(
        block
          ? `${member.code}@${member.name} was blocked.`
          : `${member.code}@${member.name} was removed.`
      );
    },
    [pushEvent, safeSend]
  );

  const kickMember = useCallback(
    (peerId: string) => removeMember(peerId, false),
    [removeMember]
  );

  const blockMember = useCallback(
    (peerId: string) => removeMember(peerId, true),
    [removeMember]
  );

  const toggleMute = useCallback((code: string) => {
    setMutedCodes((prev) => {
      const next = prev.includes(code)
        ? prev.filter((item) => item !== code)
        : [...prev, code];
      mutedRef.current = new Set(next);
      return next;
    });
  }, []);

  const sendText = useCallback(
    (rawText: string) => {
      const text = sanitizeLobbyText(rawText);
      if (!text) return false;

      const conns = Array.from(connsRef.current.values()).filter(
        (conn) => conn.open
      );
      if (conns.length === 0) {
        toast.error("No one is connected yet.");
        return false;
      }

      const id = generateId();
      seenTextRef.current.add(id);
      const msg: Message = { type: "lobby-text", id, text, at: Date.now() };
      for (const conn of conns) {
        safeSend(conn, msg);
      }
      pushEvent({
        kind: "text",
        code: selfCodeRef.current ?? "",
        name: sanitizeLobbyName(nameRef.current, true),
        text,
      });
      return true;
    },
    [pushEvent, safeSend]
  );

  const waitForBuffers = useCallback(async (conns: DataConnection[]) => {
    while (
      conns.some(
        (conn) =>
          conn.open &&
          conn.dataChannel &&
          conn.dataChannel.bufferedAmount > MAX_BUFFERED_AMOUNT
      )
    ) {
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }, []);

  const processQueue = useCallback(async () => {
    if (isSendingRef.current) return;
    isSendingRef.current = true;
    try {
      while (queueRef.current.length > 0) {
        const next = queueRef.current.shift();
        if (!next) break;

        const activeConns = next.targets
          .map((peerId) => connsRef.current.get(peerId))
          .filter((conn): conn is DataConnection => Boolean(conn?.open));

        if (activeConns.length === 0) {
          updateTransfer(next.id, (item) => ({
            ...item,
            status: "error",
            error: "Recipient disconnected",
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
          for (const conn of activeConns) safeSend(conn, meta);

          let offset = 0;
          while (offset < file.size) {
            await waitForBuffers(activeConns);
            const slice = file.slice(offset, offset + CHUNK_SIZE);
            const buffer = await slice.arrayBuffer();
            const chunkMsg: Message = { type: "chunk", id, data: buffer };
            for (const conn of activeConns) {
              if (conn.open) safeSend(conn, chunkMsg);
            }
            offset += buffer.byteLength;
            updateTransfer(id, (item) => ({
              ...item,
              bytesHandled: Math.min(offset, file.size),
            }));
          }

          await waitForBuffers(activeConns);
          const doneMsg: Message = { type: "done", id };
          for (const conn of activeConns) {
            if (conn.open) safeSend(conn, doneMsg);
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
            error: "Lobby transfer failed",
          }));
        }
      }
    } finally {
      isSendingRef.current = false;
    }
  }, [safeSend, updateTransfer, waitForBuffers]);

  const sendFilesTo = useCallback(
    (targetPeerId: string | null, files: File[]) => {
      const targets = targetPeerId
        ? [targetPeerId]
        : Array.from(connsRef.current.entries())
            .filter(([, conn]) => conn.open)
            .map(([peerId]) => peerId);

      if (targets.length === 0) {
        toast.error("Wait for at least one member to join the lobby.");
        return;
      }

      const targetCode = targetPeerId
        ? (peerIdToLobbyCode(targetPeerId) ?? undefined)
        : undefined;

      const queued: QueuedFile[] = [];
      for (const file of files) {
        if (file.size > MAX_FILE_SIZE) {
          toast.error(`"${file.name}" exceeds the 100 MB limit.`);
          continue;
        }
        const id = generateId();
        queued.push({ id, file, targets });
        setTransfers((prev) => [
          {
            id,
            name: file.name,
            size: file.size,
            mime: file.type || "application/octet-stream",
            direction: "send",
            status: "queued",
            bytesHandled: 0,
            peerCode: targetCode,
          },
          ...prev,
        ]);
      }

      if (queued.length > 0) {
        queueRef.current.push(...queued);
        void processQueue();
      }
    },
    [processQueue]
  );

  const sendFiles = useCallback(
    (files: File[]) => sendFilesTo(null, files),
    [sendFilesTo]
  );

  const clearCompletedTransfers = useCallback(() => {
    setTransfers((prev) => {
      const remaining: TransferItem[] = [];
      for (const item of prev) {
        if (item.status === "done" || item.status === "error") {
          if (item.blobUrl) {
            URL.revokeObjectURL(item.blobUrl);
            blobUrlsRef.current = blobUrlsRef.current.filter(
              (url) => url !== item.blobUrl
            );
          }
        } else {
          remaining.push(item);
        }
      }
      return remaining;
    });
  }, []);

  const resetLobby = useCallback(() => {
    setSessionKey((key) => key + 1);
  }, []);

  const endLobby = useCallback(() => {
    if (roleRef.current !== "host") {
      resetLobby();
      return;
    }
    for (const conn of connsRef.current.values()) {
      safeSend(conn, { type: "lobby-ended" });
    }
    setTimeout(() => resetLobby(), 200);
  }, [resetLobby, safeSend]);

  const leaveLobby = useCallback(() => {
    hostConnRef.current?.close();
    resetLobby();
  }, [resetLobby]);

  const lobbyMembers: LobbyMember[] =
    role === "host" && selfCode
      ? [
          {
            peerId: selfPeerId ?? "",
            code: selfCode,
            name: sanitizeLobbyName(myName, true),
            isHost: true,
          },
          ...members,
        ]
      : members;

  return {
    role,
    status,
    selfCode,
    selfPeerId,
    lobbyCode: role === "host" ? selfCode : targetCode,
    targetCode,
    myName,
    setMyName,
    members: lobbyMembers,
    pendingRequest: pendingRequests[0] ?? null,
    pendingRequests,
    errorMessage,
    transfers,
    events,
    mutedCodes,
    joinLobby,
    allowJoin,
    declineJoin,
    kickMember,
    blockMember,
    toggleMute,
    sendFiles,
    sendFilesTo,
    sendText,
    clearCompletedTransfers,
    resetLobby,
    endLobby,
    leaveLobby,
  };
}
