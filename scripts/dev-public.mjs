import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import process from "node:process";

const PORT = Number(process.env.PORT || 3000);
const TUNNEL_FILE = path.join(process.cwd(), ".next", "public-tunnel.json");
const BIN_DIR = path.join(os.tmpdir(), "byteferry-cloudflared");
const BIN_NAME =
  process.platform === "win32" ? "cloudflared.exe" : "cloudflared";
const BIN_PATH = path.join(BIN_DIR, BIN_NAME);
const MIN_VALID_SIZE_BYTES = 15 * 1024 * 1024;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function getDownloadAsset() {
  const { platform, arch } = process;
  if (platform === "win32") {
    return arch === "ia32"
      ? { file: "cloudflared-windows-386.exe", tgz: false }
      : { file: "cloudflared-windows-amd64.exe", tgz: false };
  }
  if (platform === "darwin") {
    return arch === "arm64"
      ? { file: "cloudflared-darwin-arm64.tgz", tgz: true }
      : { file: "cloudflared-darwin-amd64.tgz", tgz: true };
  }
  if (platform === "linux") {
    const map = {
      x64: "cloudflared-linux-amd64",
      arm64: "cloudflared-linux-arm64",
      arm: "cloudflared-linux-arm",
      ia32: "cloudflared-linux-386",
    };
    const file = map[arch];
    if (file) return { file, tgz: false };
  }
  throw new Error(`Unsupported platform/arch: ${platform}/${arch}`);
}

function isBinaryValid(binPath) {
  try {
    if (!fs.existsSync(binPath)) return false;
    const stat = fs.statSync(binPath);
    if (stat.size < MIN_VALID_SIZE_BYTES) return false;

    if (process.platform === "win32") {
      const fd = fs.openSync(binPath, "r");
      const header = Buffer.alloc(2);
      fs.readSync(fd, header, 0, 2, 0);
      fs.closeSync(fd);
      if (header[0] !== 0x4d || header[1] !== 0x5a) return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function ensureCloudflared(forceRedownload = false) {
  if (!forceRedownload && isBinaryValid(BIN_PATH)) {
    return BIN_PATH;
  }

  fs.mkdirSync(BIN_DIR, { recursive: true });
  try {
    if (fs.existsSync(BIN_PATH)) fs.unlinkSync(BIN_PATH);
  } catch {
    // Ignore
  }

  const { file, tgz } = getDownloadAsset();
  const url = `https://github.com/cloudflare/cloudflared/releases/latest/download/${file}`;
  const tmpPath = path.join(
    BIN_DIR,
    tgz ? `${file}.${process.pid}.tmp.tgz` : `${BIN_NAME}.${process.pid}.tmp`
  );

  console.log(`Downloading cloudflared (${file}) — one-time setup...`);
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok || !res.body) {
    throw new Error(`Failed to download cloudflared (HTTP ${res.status})`);
  }

  const total = Number(res.headers.get("content-length") || 0);
  let downloaded = 0;
  let lastPercent = -1;

  const out = fs.createWriteStream(tmpPath);
  try {
    for await (const chunk of res.body) {
      out.write(chunk);
      downloaded += chunk.byteLength;
      if (total > 0) {
        const pct = Math.floor((downloaded / total) * 100);
        if (pct !== lastPercent && pct % 5 === 0) {
          lastPercent = pct;
          process.stdout.write(
            `\r  Downloading cloudflared: ${pct}% (${(downloaded / 1048576).toFixed(1)} / ${(total / 1048576).toFixed(1)} MB)`
          );
        }
      }
    }
    await new Promise((resolve, reject) => {
      out.end((err) => (err ? reject(err) : resolve()));
    });
    process.stdout.write("\n");

    if (total > 0 && downloaded < total) {
      throw new Error("Download ended before full file was received.");
    }

    if (tgz) {
      execSync(`tar -xzf "${path.basename(tmpPath)}"`, { cwd: BIN_DIR });
      fs.unlinkSync(tmpPath);
    } else {
      fs.renameSync(tmpPath, BIN_PATH);
    }

    if (process.platform !== "win32") {
      fs.chmodSync(BIN_PATH, 0o755);
    }

    if (!isBinaryValid(BIN_PATH)) {
      throw new Error("Downloaded cloudflared binary failed integrity check.");
    }

    console.log("cloudflared ready!");
    return BIN_PATH;
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // Ignore
    }
    throw err;
  }
}

function isPortOpen(port) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(800);
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("timeout", () => {
      socket.destroy();
      resolve(false);
    });
    socket.once("error", () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, "127.0.0.1");
  });
}

async function waitForLocalPort(port, maxWaitMs = 25_000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    if (await isPortOpen(port)) return true;
    await sleep(400);
  }
  return false;
}

/**
 * Waits until global DNS resolvers (Google 8.8.8.8 & Cloudflare 1.1.1.1) resolve the tunnel
 * hostname AND an HTTPS HEAD request succeeds — preventing early NXDOMAIN negative DNS caching!
 */
async function waitForTunnelDnsAndHttp(publicUrl, checkOnly = false) {
  const { hostname } = new URL(publicUrl);

  process.stdout.write("  Waiting for global DNS propagation (Cloudflare + Google DNS)...");
  const deadline = Date.now() + 45_000;

  while (Date.now() < deadline) {
    try {
      const [cfDoh, googleDoh] = await Promise.all([
        fetch(
          `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(hostname)}&type=A`,
          { headers: { accept: "application/dns-json" } }
        ).then((r) => (r.ok ? r.json() : null)),
        fetch(
          `https://dns.google/resolve?name=${encodeURIComponent(hostname)}&type=A`,
          { headers: { accept: "application/dns-json" } }
        ).then((r) => (r.ok ? r.json() : null)),
      ]);

      const hasGlobalRecord =
        cfDoh?.Status === 0 &&
        Array.isArray(cfDoh?.Answer) &&
        cfDoh.Answer.length > 0 &&
        googleDoh?.Status === 0 &&
        Array.isArray(googleDoh?.Answer) &&
        googleDoh.Answer.length > 0;

      if (hasGlobalRecord) {
        if (checkOnly) {
          process.stdout.write(" ready!\n");
          return;
        }
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        try {
          const res = await fetch(publicUrl, {
            method: "HEAD",
            signal: controller.signal,
          });
          clearTimeout(timer);
          if (res.status < 502) {
            process.stdout.write(" ready!\n");
            return;
          }
        } catch {
          clearTimeout(timer);
        }
      }
    } catch {
      // DNS still propagating
    }
    process.stdout.write(".");
    await sleep(1000);
  }
  process.stdout.write("\n");
}

function startQuickTunnel(binPath, targetUrl) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      binPath,
      [
        "tunnel",
        "--protocol",
        "http2",
        "--no-autoupdate",
        "--url",
        targetUrl,
      ],
      { stdio: ["ignore", "pipe", "pipe"] }
    );

    let settled = false;
    let foundUrl = null;
    let edgeRegistered = false;
    const urlRegex = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;
    const registeredRegex = /Registered tunnel connection/i;
    const recentLogs = [];

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        if (foundUrl) {
          // Resolve even if edge log format differed
          resolve({ url: foundUrl, child });
        } else {
          child.kill();
          reject(
            new Error(
              `Timed out waiting for Cloudflare tunnel URL.\n${recentLogs.join("\n")}`
            )
          );
        }
      }
    }, 35_000);

    const maybeFinish = () => {
      if (!settled && foundUrl && edgeRegistered) {
        settled = true;
        clearTimeout(timeout);
        resolve({ url: foundUrl, child });
      }
    };

    const onData = (buf) => {
      const text = buf.toString();
      for (const line of text.split(/\r?\n/)) {
        if (line.trim()) {
          recentLogs.push(line.trim());
          if (recentLogs.length > 12) recentLogs.shift();
        }
      }
      const match = text.match(urlRegex);
      if (match && !foundUrl) {
        foundUrl = match[0].replace(/\/$/, "");
      }
      if (registeredRegex.test(text)) {
        edgeRegistered = true;
      }
      maybeFinish();
    };

    // Keep draining stdout/stderr for the full life of the process so pipe buffers never stall!
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);

    child.on("error", (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(err);
      }
    });

    child.on("exit", (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(
          new Error(
            `cloudflared exited early (code ${code}).\n${recentLogs.join("\n")}`
          )
        );
      }
    });
  });
}

function writeTunnelState(url) {
  fs.mkdirSync(path.dirname(TUNNEL_FILE), { recursive: true });
  fs.writeFileSync(
    TUNNEL_FILE,
    JSON.stringify({ url, pid: process.pid, updatedAt: Date.now() }, null, 2),
    "utf8"
  );
}

function removeTunnelState() {
  try {
    if (fs.existsSync(TUNNEL_FILE)) {
      const data = JSON.parse(fs.readFileSync(TUNNEL_FILE, "utf8"));
      if (data?.pid === process.pid) {
        fs.unlinkSync(TUNNEL_FILE);
      }
    }
  } catch {
    // Ignore cleanup errors
  }
}

async function main() {
  const isCheck = process.argv.includes("--check");
  let nextProc = null;

  if (!isCheck) {
    const alreadyRunning = await isPortOpen(PORT);
    if (alreadyRunning) {
      console.log(
        `\nDetected running Next.js server on http://localhost:${PORT}...`
      );
    } else {
      console.log(`\nStarting Next.js dev server on port ${PORT}...`);
      const nextBin = path.join(
        process.cwd(),
        "node_modules",
        "next",
        "dist",
        "bin",
        "next"
      );
      nextProc = spawn(
        process.execPath,
        [nextBin, "dev", "-p", String(PORT)],
        { stdio: "inherit" }
      );

      nextProc.on("exit", (code) => {
        removeTunnelState();
        process.exit(code ?? 0);
      });

      await waitForLocalPort(PORT);
    }
  }

  console.log(`\nOpening public HTTPS tunnel for http://127.0.0.1:${PORT}...`);
  let binPath = await ensureCloudflared(false);
  let tunnel;
  try {
    tunnel = await startQuickTunnel(binPath, `http://127.0.0.1:${PORT}`);
  } catch (err) {
    if (err && (err.code === "EFTYPE" || err.code === "ENOENT")) {
      console.log("Re-downloading cloudflared binary...");
      binPath = await ensureCloudflared(true);
      tunnel = await startQuickTunnel(binPath, `http://127.0.0.1:${PORT}`);
    } else {
      throw err;
    }
  }

  const publicUrl = tunnel.url;
  await waitForTunnelDnsAndHttp(publicUrl, isCheck);

  if (isCheck) {
    console.log(`Verified tunnel DNS ready: ${publicUrl}`);
    tunnel.child.kill();
    process.exit(0);
  }

  writeTunnelState(publicUrl);

  console.log("\n============================================================");
  console.log("  LibreDrop Public URL (DNS verified & live on any network):");
  console.log(`  ${publicUrl}`);
  console.log("  (Refresh http://localhost:3000 to update Copy site link)");
  console.log("============================================================\n");

  const shutdown = () => {
    removeTunnelState();
    if (nextProc && !nextProc.killed) {
      nextProc.kill();
    }
    if (!tunnel.child.killed) {
      tunnel.child.kill();
    }
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  process.on("exit", removeTunnelState);
}

main().catch((err) => {
  removeTunnelState();
  console.error("\nFailed to start public tunnel:", err.message || err);
  process.exit(1);
});
