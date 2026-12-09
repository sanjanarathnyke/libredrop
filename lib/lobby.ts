export const MAX_LOBBY_MEMBERS = 8;
export const MAX_LOBBY_TEXT_LENGTH = 500;

const UNSAFE_CHARS =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\u202A-\u202E\u2066-\u2069\uFEFF]/g;

const RESERVED_NAMES = new Set([
  "system",
  "admin",
  "administrator",
  "moderator",
  "mod",
  "you",
  "me",
  "server",
]);

/**
 * Names are cosmetic; the 6-character code is the identity. Still keep them
 * short, printable and free of characters that would break the CODE@name format.
 */
export function sanitizeLobbyName(raw: unknown, allowReserved = false): string {
  const input = typeof raw === "string" ? raw : "";
  let name = input
    .replace(UNSAFE_CHARS, " ")
    .replace(/[@<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (name.length > 20) name = name.slice(0, 20).trim();
  if (!name) return "Guest";
  if (!allowReserved && RESERVED_NAMES.has(name.toLowerCase())) return "Guest";
  return name;
}

/** Text drops are plain text only — no markdown or HTML is interpreted. */
export function sanitizeLobbyText(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/\r\n?/g, "\n")
    .replace(UNSAFE_CHARS, "")
    .trim();
  if (!cleaned) return null;
  return cleaned.slice(0, MAX_LOBBY_TEXT_LENGTH);
}
