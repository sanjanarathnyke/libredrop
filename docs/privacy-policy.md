# Privacy Policy

[Back to LibreDrop](/)

*Last updated: December 8, 2026*

**No accounts, no file storage.** LibreDrop (hosted at https://v0-libredrop-site.vercel.app/) does not require registration and does not store your files on any server. Files are transferred directly between connected browsers using WebRTC in both 1-to-1 File sharing and Broadcast mode.

**We store nothing.** LibreDrop does not keep files, file names, transfer history or user profiles. Session IDs exist only while the page is open.

**IP addresses.** LibreDrop does not log or store IP addresses. However, the services that make it work (Vercel hosting, the PeerJS signaling server, STUN/TURN servers) may process IP addresses as part of their normal operation, and the device you share with may see your IP address due to how WebRTC connects devices. See their privacy policies for details.

**What other people see.** Before you accept a file, the sender sees your device name, and you see their file name, size and type. In Broadcast mode, the host can see all connected receivers. Only share with people you trust.

**Signaling & WebRTC pairing.** To establish a peer-to-peer connection, the PeerJS signaling server handles temporary session IDs and WebRTC handshake metadata needed to pair devices.

**Encrypted relays.** When a direct peer-to-peer connection cannot be established on restrictive networks, a TURN relay server may carry the DTLS-encrypted WebRTC data between devices in real time without storing files.

**Encryption.** All WebRTC data is encrypted in transit (DTLS). LibreDrop does not add a separate layer of encryption on top.

**Third-party services.** LibreDrop uses Vercel (website hosting), the PeerJS signaling server, and STUN/TURN servers to work. These services have their own privacy policies.

**Cookies and local storage.** LibreDrop does not use cookies. *(Edit this line if you store anything in the browser, e.g. a saved device name.)*

**Future changes.** If analytics, ads, or additional third-party services are added in the future, this privacy policy will be updated to describe what data they collect.