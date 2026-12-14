# LibreDrop

![LibreDrop](public/libredrop.png)

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](https://opensource.org/licenses/MIT)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org/)
[![WebRTC](https://img.shields.io/badge/WebRTC-P2P-24d69a)](https://webrtc.org/)

Open-source file sharing from browser to browser. Send files between laptops, phones and tablets with no login, no app to install and no server-side file storage.

**Live demo:** https://v0-libredrop-site.vercel.app/

## Features

- **Direct sharing (1-to-1):** connect with a 6-character Share ID or QR code and send both ways
- **Broadcast (1-to-many):** send once to multiple receive-only listeners using a separate Broadcast ID, shared via a join QR code or invite link
- **Permission first:** every connection needs an Allow from the other side
- **Live device list:** see who is connected to a broadcast
- **Private by design:** no accounts, cookies or database; transfers are encrypted with WebRTC DTLS
- **Works across networks:** STUN/TURN support for Wi-Fi and mobile data
- **Responsive UI:** neobrutalist design for desktop and mobile, with a built-in guide and FAQ

## How to use

### Direct sharing

1. Open LibreDrop on both devices
2. Enter the other device's Share ID (or scan its QR code) and request a connection
3. The other side taps **Allow**
4. Drop or select your files

### Broadcast

1. Open **Broadcast** and share your Broadcast ID, QR code, or invite link
2. Listeners choose **Join Broadcast** and enter the ID
3. Allow each request
4. Send files to everyone at once

> Keep the page open on all devices until the transfer finishes.

## Tech stack

Next.js 16, TypeScript, Tailwind CSS v4, shadcn with neobrutalism styling, PeerJS (WebRTC), qrcode.react, react-dropzone

## Getting started

Requires Node.js 20+.

```bash
git clone https://github.com/sanjanarathnyke/libredrop.git
cd libredrop
npm install
npm run dev:local
```

Open http://localhost:3000.

| Command | Purpose |
|---|---|
| `npm run dev:local` | Local development, same Wi-Fi |
| `npm run dev` | Development with a public Cloudflare tunnel |
| `npm run build` | Production build |
| `npm run start` | Run the production build |

## Sharing modes

- **File sharing (1-to-1):** share a 6-character ID, approve the peer, then send files both ways.
- **Broadcast:** one host sends files to many connected listeners in receive-only mode.
- **Lobby:** an invite-only room where the host approves each member once, and everyone can send files and notes to everyone else.

Lobby members connect directly to each other in a mesh, so every member can see the others' public IP addresses. Only invite people you trust. The lobby and its activity feed disappear when the host ends it.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

Copy `.env.example` to `.env.local` to set a custom public URL (`NEXT_PUBLIC_APP_URL`) or your own TURN server (Cloudflare, Metered.ca or a static server) for strict networks.

### Bot protection (Cloudflare Turnstile)

Public deployments can require a one-time human check before any transfer page starts a PeerJS connection. The Turnstile session is exchanged for a signed, httpOnly cookie that also gates `/api/ice` (which hands out TURN credentials).

1. Create a Turnstile widget in the Cloudflare dashboard and add your domains (e.g. `libredrop.vercel.app`, your custom domain, and `localhost` for development).
2. Set the two environment variables (locally in `.env.local`, and in Vercel under Project → Settings → Environment Variables):

   | Variable | Where | Example |
   |---|---|---|
   | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Public (shipped to the browser) | `0x4AAA...` |
   | `TURNSTILE_SECRET_KEY` | Server only — mark as Sensitive | `0x4AAA...` |

3. Redeploy. `NEXT_PUBLIC_*` values are inlined at build time, so changing the site key requires a new deployment. If either key is missing, the challenge is skipped and the app behaves as before.

## Privacy

Files are never stored on a server. A signaling server helps devices find each other, and when a direct connection isn't possible, encrypted data passes through a TURN relay. See the Privacy Policy on the live site.

## Contributing

Issues and pull requests are welcome.

1. Fork the repo
2. Create a branch: `git checkout -b feature/my-feature`
3. Commit your changes
4. Push and open a pull request

## License

Released under the [MIT License](LICENSE).
