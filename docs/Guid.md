# byteferry (working name)

Browser-to-browser file sharing. Open the site, scan or share a link, send files. No login, no database, no file storage.

## Stack

- Next.js (App Router, TypeScript, Tailwind CSS)
- neobrutalism.dev components
- PeerJS (WebRTC data channel + signaling)
- qrcode.react, react-dropzone

## Setup

```bash
pnpm create next-app@latest byteferry --ts --tailwind --app
cd byteferry
pnpm dlx shadcn@latest init https://neobrutalism.dev/r/styling/blue.json
pnpm dlx shadcn@latest add https://neobrutalism.dev/r/button.json https://neobrutalism.dev/r/card.json https://neobrutalism.dev/r/progress.json https://neobrutalism.dev/r/accordion.json https://neobrutalism.dev/r/dialog.json https://neobrutalism.dev/r/sonner.json
pnpm add peerjs qrcode.react react-dropzone
```

## Structure

```
app/
  page.tsx            # home: all sharing happens here
  privacy/page.tsx
  terms/page.tsx
components/
  share-box.tsx       # switches UI by state
  qr-panel.tsx
  drop-zone.tsx
  transfer-list.tsx
  faq.tsx
  footer.tsx
hooks/
  use-peer.ts         # connection + transfer logic
lib/
  protocol.ts         # message types
```

## Pages

| Route | Content |
|---|---|
| `/` | Title, tagline, share box, FAQ, footer |
| `/privacy` | Privacy policy |
| `/terms` | Terms of use |

Footer links (privacy, terms, GitHub) open in a new tab so transfers are not interrupted.

## States on `/`

| State | UI |
|---|---|
| `waiting` | QR code + "Copy link" |
| `connecting` | "Connecting..." |
| `request` | Host sees "Accept connection?" dialog |
| `connected` | Drop zone + transfer list |
| `disconnected` | "New session" button |
| `error` | Short message + "Try again" |

## Connection flow

1. Host opens `/` and gets a peer ID. Link is `/?to=<id>`.
2. Guest opens the link and connects with `reliable: true`.
3. Host accepts or rejects. No files move before accept.
4. Host allows one guest only; reject any other.
5. Both sides can send.

## Transfer protocol

```ts
export type Message =
  | { type: "accept" }
  | { type: "reject" }
  | { type: "meta"; id: string; name: string; size: number; mime: string }
  | { type: "chunk"; id: string; data: ArrayBuffer }
  | { type: "done"; id: string };
```

- Read with `file.slice()`, 64 KB per chunk
- Send files one at a time
- Pause while `conn.dataChannel.bufferedAmount` is over 1 MB
- Receiver collects chunks, builds a `Blob` on `done`, shows a download button
- Progress = bytes handled / `size` (sender side shows bytes queued)
- Limit: 100 MB per file, checked on both sides

## UI

- Neobrutalism: thick black borders, hard shadows, flat bright colors
- One centered column, mobile first
- Large tap targets; the drop zone also opens the file picker on tap
- Toasts for connected, received and failed

## FAQ content

- **How are files shared?** Directly between browsers using WebRTC.
- **Are files stored?** No. On some networks they pass through an encrypted relay.
- **Need an account?** No.
- **Size limit?** 100 MB per file. Keep both pages open.

## Privacy page must say

- No accounts, no file storage
- The PeerJS signaling server handles connection IDs and network info
- Connected devices may see each other's IP address
- A relay may carry encrypted data when a direct connection fails
- Anything added later (analytics, ads)

## Build order

1. Setup and layout
2. `use-peer.ts`: connect, accept, disconnect
3. QR and copy link
4. Chunked transfer with progress
5. FAQ, privacy, terms
6. Deploy to Vercel, test on real devices

## Test before release

- [ ] Laptop to laptop, same Wi-Fi
- [ ] Laptop to Android and iPhone, both directions
- [ ] Phone on mobile data (if it fails, add a TURN server)
- [ ] 100 MB file
- [ ] Multiple files
- [ ] Page closed mid-transfer
- [ ] Second guest is rejected

## Later

- TURN server via PeerJS `config.iceServers`
- Self-hosted PeerServer
- Bigger files with streaming to disk
- Text and clipboard sharing

## License

MIT