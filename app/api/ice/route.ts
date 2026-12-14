import { connection } from "next/server";
import { hasValidTurnstileSession } from "@/lib/turnstile";

const DEFAULT_STUN_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.cloudflare.com:3478" },
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:global.stun.twilio.com:3478" },
];

// PeerJS official built-in TURN relays (UDP + TCP fallback for 4G/5G & CGNAT networks)
const DEFAULT_PEERJS_TURN_SERVERS: RTCIceServer[] = [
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

async function fetchCloudflareTurn(): Promise<RTCIceServer[] | null> {
  const keyId = process.env.CF_TURN_KEY_ID;
  const apiToken = process.env.CF_TURN_API_TOKEN;
  if (!keyId || !apiToken) return null;

  try {
    const res = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ttl: 86400 }),
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { iceServers?: RTCIceServer | RTCIceServer[] };
    if (!data?.iceServers) return null;
    return Array.isArray(data.iceServers) ? data.iceServers : [data.iceServers];
  } catch {
    return null;
  }
}

async function fetchMeteredTurn(): Promise<RTCIceServer[] | null> {
  const domain = process.env.METERED_DOMAIN;
  const apiKey = process.env.METERED_API_KEY;
  if (!domain || !apiKey) return null;

  try {
    const cleanDomain = domain.replace(/^https?:\/\//, "").replace(/\/$/, "");
    const res = await fetch(
      `https://${cleanDomain}/api/v1/turn/credentials?apiKey=${encodeURIComponent(apiKey)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    const servers = (await res.json()) as RTCIceServer[];
    return Array.isArray(servers) && servers.length > 0 ? servers : null;
  } catch {
    return null;
  }
}

function getStaticTurn(): RTCIceServer[] | null {
  const rawUrls = process.env.TURN_URLS || process.env.TURN_URL;
  if (!rawUrls) return null;
  const urls = rawUrls
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean);
  if (urls.length === 0) return null;

  return [
    {
      urls,
      username: process.env.TURN_USERNAME || undefined,
      credential: process.env.TURN_CREDENTIAL || undefined,
    },
  ];
}

export async function GET() {
  await connection();

  // TURN credentials are the expensive part of this app: only hand them to
  // browsers that passed the Turnstile check (skipped when Turnstile is unset).
  if (!(await hasValidTurnstileSession())) {
    return Response.json(
      { error: "Turnstile verification required.", iceServers: [], hasTurn: false },
      { status: 403 }
    );
  }

  const cfTurn = await fetchCloudflareTurn();
  if (cfTurn && cfTurn.length > 0) {
    return Response.json({
      iceServers: [...DEFAULT_STUN_SERVERS, ...cfTurn, ...DEFAULT_PEERJS_TURN_SERVERS],
      hasTurn: true,
    });
  }

  const meteredTurn = await fetchMeteredTurn();
  if (meteredTurn && meteredTurn.length > 0) {
    return Response.json({
      iceServers: [...DEFAULT_STUN_SERVERS, ...meteredTurn, ...DEFAULT_PEERJS_TURN_SERVERS],
      hasTurn: true,
    });
  }

  const staticTurn = getStaticTurn();
  if (staticTurn && staticTurn.length > 0) {
    return Response.json({
      iceServers: [...DEFAULT_STUN_SERVERS, ...staticTurn, ...DEFAULT_PEERJS_TURN_SERVERS],
      hasTurn: true,
    });
  }

  return Response.json({
    iceServers: [...DEFAULT_STUN_SERVERS, ...DEFAULT_PEERJS_TURN_SERVERS],
    hasTurn: true,
  });
}
