export const CHUNK_SIZE = 16 * 1024; // 16 KB (safe for iOS Safari SCTP maxMessageSize)
export const MAX_BUFFERED_AMOUNT = 1024 * 1024; // 1 MB
export const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100 MB

export const PEER_ID_PREFIX = "libredrop-";
export const BROADCAST_PEER_ID_PREFIX = "libredrop-bc-";
export const LOBBY_PEER_ID_PREFIX = "libredrop-lobby-";
const LEGACY_PEER_ID_PREFIX = "byteferry-";
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const SHORT_CODE_LENGTH = 6;

export type Message =
  | { type: "hello" }
  | { type: "accept" }
  | { type: "reject" }
  | { type: "meta"; id: string; name: string; size: number; mime: string }
  | { type: "chunk"; id: string; data: ArrayBuffer }
  | { type: "done"; id: string }
  | { type: "peers"; host: string; peers: string[] }
  | { type: "lobby-hello"; name: string }
  | { type: "lobby-roster"; host: string; members: LobbyMemberInfo[] }
  | { type: "lobby-text"; id: string; text: string; at: number }
  | { type: "lobby-kicked" }
  | { type: "lobby-ended" }
  | { type: "lobby-full" };

export interface LobbyMemberInfo {
  code: string;
  name: string;
  isHost: boolean;
}

export type PeerStatus =
  | "waiting"
  | "connecting"
  | "request"
  | "connected"
  | "disconnected"
  | "error";

export type TransferDirection = "send" | "receive";
export type TransferStatus = "queued" | "transferring" | "done" | "error";

export interface TransferItem {
  id: string;
  name: string;
  size: number;
  mime: string;
  direction: TransferDirection;
  status: TransferStatus;
  bytesHandled: number;
  blobUrl?: string;
  error?: string;
  /** Lobby mode: the peer code this transfer is with (absent for 1-to-1/broadcast). */
  peerCode?: string;
}

export function generateShortCode(length = SHORT_CODE_LENGTH): string {
  const bytes = new Uint8Array(length);
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.getRandomValues === "function"
  ) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return code;
}

/**
 * Extracts a room code or peer ID from user input (supports raw code like "K7M4P9",
 * dashed code like "K7M-4P9", or a pasted URL like "http://192.168.1.5:3000/K7M4P9" or "/?to=K7M4P9").
 */
export function extractCodeFromInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  if (
    trimmed.includes("://") ||
    trimmed.includes("?to=") ||
    trimmed.includes("/")
  ) {
    try {
      const url = trimmed.startsWith("http")
        ? new URL(trimmed)
        : new URL(trimmed, "http://placeholder.local");
      const toParam = url.searchParams.get("to");
      if (toParam) return normalizeDisplayCode(toParam);
      const seg = url.pathname.split("/").filter(Boolean).pop();
      if (seg) return normalizeDisplayCode(seg);
    } catch {
      // Fall through to plain code normalization
    }
  }

  return normalizeDisplayCode(trimmed);
}

export function normalizeDisplayCode(codeOrPeerId: string): string {
  let clean = codeOrPeerId.trim();
  if (clean.toLowerCase().startsWith(PEER_ID_PREFIX)) {
    clean = clean.slice(PEER_ID_PREFIX.length);
  } else if (clean.toLowerCase().startsWith(LEGACY_PEER_ID_PREFIX)) {
    clean = clean.slice(LEGACY_PEER_ID_PREFIX.length);
  }
  const compact = clean.replace(/[\s-]/g, "");
  if (/^[A-Za-z0-9]{4,10}$/.test(compact)) {
    return compact.toUpperCase();
  }
  return clean;
}

export function codeToPeerId(codeOrPeerId: string): string {
  const clean = codeOrPeerId.trim();
  if (!clean) return "";
  if (clean.toLowerCase().startsWith(PEER_ID_PREFIX)) {
    return `${PEER_ID_PREFIX}${clean.slice(PEER_ID_PREFIX.length).toUpperCase()}`;
  }
  if (clean.toLowerCase().startsWith(LEGACY_PEER_ID_PREFIX)) {
    return `${PEER_ID_PREFIX}${clean.slice(LEGACY_PEER_ID_PREFIX.length).toUpperCase()}`;
  }
  const compact = clean.replace(/[\s-]/g, "");
  if (/^[A-Za-z0-9]{4,10}$/.test(compact)) {
    return `${PEER_ID_PREFIX}${compact.toUpperCase()}`;
  }
  return clean;
}

export function peerIdToCode(peerId: string | null): string | null {
  if (!peerId) return null;
  if (peerId.startsWith(BROADCAST_PEER_ID_PREFIX)) {
    return peerId.slice(BROADCAST_PEER_ID_PREFIX.length);
  }
  if (peerId.startsWith(PEER_ID_PREFIX)) {
    return peerId.slice(PEER_ID_PREFIX.length);
  }
  if (peerId.startsWith(LEGACY_PEER_ID_PREFIX)) {
    return peerId.slice(LEGACY_PEER_ID_PREFIX.length);
  }
  return peerId;
}

export function broadcastCodeToPeerId(code: string): string {
  const clean = normalizeDisplayCode(code);
  if (!clean) return "";
  return `${BROADCAST_PEER_ID_PREFIX}${clean}`;
}

export function normalizeLobbyCode(codeOrPeerId: string): string {
  let clean = codeOrPeerId.trim();
  if (clean.includes("://") || clean.includes("/") || clean.includes("?id=")) {
    try {
      const url = clean.includes("://")
        ? new URL(clean)
        : new URL(clean, "http://placeholder.local");
      const id = url.searchParams.get("id");
      if (id) clean = id;
    } catch {
      // Fall through to plain code normalization
    }
  }
  if (clean.toLowerCase().startsWith(LOBBY_PEER_ID_PREFIX)) {
    clean = clean.slice(LOBBY_PEER_ID_PREFIX.length);
  }
  return normalizeDisplayCode(clean);
}

export function lobbyCodeToPeerId(codeOrPeerId: string): string {
  const clean = normalizeLobbyCode(codeOrPeerId);
  if (!clean) return "";
  return `${LOBBY_PEER_ID_PREFIX}${clean}`;
}

export function peerIdToLobbyCode(peerId: string | null): string | null {
  if (!peerId) return null;
  if (peerId.startsWith(LOBBY_PEER_ID_PREFIX)) {
    return peerId.slice(LOBBY_PEER_ID_PREFIX.length);
  }
  return peerId;
}

export function isLobbyPeerId(peerId: string): boolean {
  return peerId.startsWith(LOBBY_PEER_ID_PREFIX);
}

export function isValidLobbyCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}

export function isProtocolMessage(data: unknown): data is Message {
  if (!data || typeof data !== "object" || !("type" in data)) return false;
  const msg = data as { type: unknown };
  return (
    msg.type === "hello" ||
    msg.type === "accept" ||
    msg.type === "reject" ||
    msg.type === "meta" ||
    msg.type === "chunk" ||
    msg.type === "done" ||
    msg.type === "peers" ||
    msg.type === "lobby-hello" ||
    msg.type === "lobby-roster" ||
    msg.type === "lobby-text" ||
    msg.type === "lobby-kicked" ||
    msg.type === "lobby-ended" ||
    msg.type === "lobby-full"
  );
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  const value = bytes / Math.pow(1024, i);
  return `${value >= 100 || i === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[i]}`;
}
