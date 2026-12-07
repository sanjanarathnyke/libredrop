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
const MIN_VALID_SIZE_BYTES = 15 * 1024 * 1024; // cloudflared binary is ~35-45 MB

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
      // Verify Windows PE "MZ" magic header so truncated/HTML files never cause spawn EFTYPE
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

function startQuickTunnel(binPath, targetUrl) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      binPath,
      ["tunnel", "--no-autoupdate", "--url", targetUrl],
      { stdio: ["ignore", "pipe", "pipe"] }
    );

    let settled = false;
    const urlRegex = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;
    const recentLogs = [];

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill();
        reject(
          new Error(
            `Timed out waiting for Cloudflare tunnel URL.\n${recentLogs.join("\n")}`
          )
        );
      }
    }, 30_000);

    const onData = (buf) => {
      const text = buf.toString();
      for (const line of text.split(/\r?\n/)) {
        if (line.trim()) {
          recentLogs.push(line.trim());
          if (recentLogs.length > 12) recentLogs.shift();
        }
      }
      const match = text.match(urlRegex);
      if (match && !settled) {
        settled = true;
        clearTimeout(timeout);
        resolve({
          url: match[0].replace(/\/$/, ""),
          child,
        });
      }
    };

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
  console.log(`\nPreparing public tunnel for http://127.0.0.1:${PORT}...`);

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
  writeTunnelState(publicUrl);

  console.log("\n============================================================");
  console.log("  Public URL (works on ANY Wi-Fi or 4G/5G mobile data):");
  console.log(`  ${publicUrl}`);
  console.log("============================================================\n");

  if (process.argv.includes("--check")) {
    removeTunnelState();
    tunnel.child.kill();
    process.exit(0);
  }

  const alreadyRunning = await isPortOpen(PORT);
  let nextProc = null;

  if (alreadyRunning) {
    console.log(
      `Attached to running dev server on http://localhost:${PORT}!\nRefresh your browser tab so the QR code updates to ${publicUrl}\n`
    );
  } else {
    const nextBin = path.join(
      process.cwd(),
      "node_modules",
      "next",
      "dist",
      "bin",
      "next"
    );
    nextProc = spawn(process.execPath, [nextBin, "dev", "-p", String(PORT)], {
      stdio: "inherit",
      env: {
        ...process.env,
        PUBLIC_TUNNEL_URL: publicUrl,
      },
    });

    nextProc.on("exit", (code) => {
      removeTunnelState();
      tunnel.child.kill();
      process.exit(code ?? 0);
    });
  }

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
