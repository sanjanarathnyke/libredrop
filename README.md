# LibreDrop

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](https://opensource.org/licenses/MIT)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org/)
[![WebRTC](https://img.shields.io/badge/WebRTC-P2P-24d69a)](https://webrtc.org/)

**LibreDrop** is an open-source, browser-to-browser file sharing web app built on WebRTC. Share files directly between devices — **1-to-1** or **1-to-many Broadcast** — with no login, no database, and no server-side file storage.

**Live Demo:** [https://v0-libredrop-site.vercel.app/](https://v0-libredrop-site.vercel.app/)

---

## Features

- **1-to-1 File Sharing (`/`)**: Connect two devices using a 6-character Share ID or QR code. Both sides can send and receive files after explicit **Allow / Decline** permission.
- **1-to-Many Broadcast (`/broadcast`)**: Host a broadcast room using an isolated Broadcast ID (`libredrop-bc-*`). Multiple listeners can join in receive-only mode, and all connected devices see the live **Connected devices** list.
- **Direct WebRTC + DTLS Encryption**: Files are sliced into **16 KB** chunks (`file.slice()`), streamed with **1 MB** `bufferedAmount` backpressure, and encrypted in transit via WebRTC DTLS.
- **No Accounts, No Storage**: Zero cookies, zero databases, and zero file uploads to any server.
- **Cross-Network Ready**: Includes built-in STUN/TURN support (`/api/ice`) and a one-command Cloudflare Quick Tunnel (`npm run dev`) for testing across different Wi-Fi or 4G/5G networks locally.
- **Neobrutalist UI**: Responsive desktop sidebar and mobile navigation with visual SVG guides (`/guide`) and FAQ (`/faq`).

---

## Tech Stack

- **Framework**: [Next.js 16](https://nextjs.org/) (App Router, Turbopack, TypeScript)
- **Styling & UI**: [Tailwind CSS v4](https://tailwindcss.com/), `shadcn` + Neobrutalism, `lucide-react`, `sonner`
- **WebRTC & Signaling**: [PeerJS](https://peerjs.com/)
- **Utilities**: `qrcode.react`, `react-dropzone`

---

## Getting Started

### Prerequisites

- Node.js 20+
- npm / pnpm

### Installation

```bash
git clone https://github.com/sanjanarathnyke/libredrop.git
cd libredrop
npm install
```

### Development

- **With public HTTPS tunnel** (works across different Wi-Fi / 4G/5G networks):
  ```bash
  npm run dev
  ```
- **Local / same Wi-Fi only** (without Cloudflare tunnel):
  ```bash
  npm run dev:local
  ```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build

```bash
npm run build
npm run start
```

---

## Environment Variables (Optional)

Copy `.env.example` to `.env.local` if you want to pin a custom public URL or add your own TURN relay credentials for strict mobile carrier NATs:

```env
# Optional: Force a specific public site URL for QR codes & copied links
# NEXT_PUBLIC_APP_URL=https://v0-libredrop-site.vercel.app

# Optional: Cloudflare Realtime TURN
# CF_TURN_KEY_ID=
# CF_TURN_API_TOKEN=

# Optional: Metered.ca TURN
# METERED_DOMAIN=yourapp.metered.live
# METERED_API_KEY=

# Optional: Custom static TURN server
# TURN_URLS=turn:turn.example.com:3478,turns:turn.example.com:443?transport=tcp
# TURN_USERNAME=
# TURN_CREDENTIAL=
```

---

## Project Structure

```text
app/
  page.tsx              # 1-to-1 File sharing
  broadcast/page.tsx    # 1-to-Many Broadcast mode
  guide/page.tsx        # Visual SVG guides
  faq/page.tsx          # Frequently asked questions
  privacy/page.tsx      # Privacy policy
  terms/page.tsx        # Terms of use
  api/ice/route.ts      # STUN/TURN ICE server configuration
  api/lan-ip/route.ts   # Local LAN IP & tunnel URL detection
components/
  peer-provider.tsx     # Persistent WebRTC context across routes
  share-box.tsx         # 1-to-1 connection & transfer UI
  broadcast-box.tsx     # 1-to-Many broadcast UI
  sidebar.tsx           # Responsive sidebar & mobile nav
hooks/
  use-peer.ts           # 1-to-1 WebRTC hook
  use-broadcast.ts      # 1-to-Many WebRTC hook
lib/
  protocol.ts           # Message types, chunking & ID helpers
```

---

## Contributing

Contributions, issues, and feature requests are welcome! Feel free to open an issue or submit a pull request.

## License

This project is open-source software licensed under the [MIT License](https://opensource.org/licenses/MIT).
