import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { connection } from "next/server";

const VIRTUAL_ADAPTER_PATTERN =
  /vethernet|wsl|hyper-v|docker|vmware|virtualbox|vbox|loopback|tailscale|zerotier|hamachi|tun|tap/i;

function isPrivateLanIp(ip: string): boolean {
  if (ip.startsWith("192.168.")) return true;
  if (ip.startsWith("10.")) return true;
  const match172 = /^172\.(\d+)\./.exec(ip);
  if (match172) {
    const second = Number(match172[1]);
    return second >= 16 && second <= 31;
  }
  return false;
}

function detectLanIpv4(): string | null {
  const interfaces = os.networkInterfaces();
  const candidates: { ip: string; score: number }[] = [];

  for (const [name, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;
    const isVirtual = VIRTUAL_ADAPTER_PATTERN.test(name);

    for (const addr of addrs) {
      if (addr.family !== "IPv4" || addr.internal) continue;
      if (addr.address.startsWith("169.254.")) continue;

      let score = 0;
      if (!isVirtual) score += 100;
      if (addr.address.startsWith("192.168.")) score += 40;
      else if (addr.address.startsWith("10.")) score += 30;
      else if (isPrivateLanIp(addr.address)) score += 20;
      if (/wi-?fi|wlan|ethernet|en0|eth0/i.test(name)) score += 25;

      candidates.push({ ip: addr.address, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.ip ?? null;
}

function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function detectPublicOrigin(): string | null {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.PUBLIC_TUNNEL_URL;
  if (envUrl) {
    return envUrl.trim().replace(/\/$/, "");
  }

  try {
    const tunnelFile = path.join(process.cwd(), ".next", "public-tunnel.json");
    if (fs.existsSync(tunnelFile)) {
      const parsed = JSON.parse(fs.readFileSync(tunnelFile, "utf8")) as {
        url?: string;
        pid?: number;
      };
      if (parsed?.url && (!parsed.pid || isPidAlive(parsed.pid))) {
        return parsed.url.trim().replace(/\/$/, "");
      }
    }
  } catch {
    // Ignore read errors
  }

  return null;
}

export async function GET() {
  await connection();
  const publicOrigin = detectPublicOrigin();
  const ip = detectLanIpv4();

  return Response.json({
    publicOrigin,
    ip,
    isPublic: Boolean(publicOrigin),
  });
}
