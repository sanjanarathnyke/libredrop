import { Card, CardContent } from "@/components/ui/card";

export function Guide() {
  return (
    <section id="guide" className="w-full scroll-mt-6 space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-heading tracking-tight sm:text-4xl">
          Guide
        </h1>
        <p className="text-sm text-foreground/75">
          Two ways to share — pick 1-to-1 Direct or 1-to-Many Broadcast, or join
          a broadcast by scanning its QR code.
        </p>
      </div>

      {/* 1. Direct (1-to-1 P2P) */}
      <Card className="w-full gap-0 overflow-hidden bg-secondary-background py-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-border bg-main/25 px-5 py-3.5">
          <h2 className="text-lg font-heading">1. Direct (1-to-1 P2P)</h2>
          <span className="rounded-full border-2 border-border bg-main px-3 py-0.5 text-xs font-heading">
            Two-way transfer
          </span>
        </div>

        <CardContent className="space-y-5 p-5 sm:p-6">
          <div className="overflow-hidden rounded-base border-2 border-border bg-[#f8fffb] p-3 shadow-shadow">
            <img
              src="/p2p-share.svg"
              alt="1-to-1 peer-to-peer file sharing diagram"
              className="h-auto w-full object-contain"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
            <div className="rounded-base border-2 border-border bg-background/60 p-3">
              <p className="font-heading">1. Open site</p>
              <p className="mt-0.5 text-foreground/70">
                Both devices get a 6-char ID.
              </p>
            </div>
            <div className="rounded-base border-2 border-border bg-background/60 p-3">
              <p className="font-heading">2. Paste ID</p>
              <p className="mt-0.5 text-foreground/70">
                Enter friend&apos;s ID &amp; request.
              </p>
            </div>
            <div className="rounded-base border-2 border-border bg-background/60 p-3">
              <p className="font-heading">3. Tap Allow</p>
              <p className="mt-0.5 text-foreground/70">
                Friend approves the popup.
              </p>
            </div>
            <div className="rounded-base border-2 border-border bg-background/60 p-3">
              <p className="font-heading">4. Drop &amp; send</p>
              <p className="mt-0.5 text-foreground/70">
                Direct WebRTC, no storage.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Broadcast (1-to-Many) */}
      <Card className="w-full gap-0 overflow-hidden bg-secondary-background py-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-border bg-[#fbd24c]/45 px-5 py-3.5">
          <h2 className="text-lg font-heading">2. Broadcast (1-to-Many)</h2>
          <span className="rounded-full border-2 border-border bg-[#fbd24c] px-3 py-0.5 text-xs font-heading">
            Host to all listeners
          </span>
        </div>

        <CardContent className="space-y-5 p-5 sm:p-6">
          <div className="overflow-hidden rounded-base border-2 border-border bg-[#f8fffb] p-3 shadow-shadow">
            <img
              src="/broadcast.svg"
              alt="1-to-Many broadcast file sharing diagram"
              className="h-auto w-full object-contain"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
            <div className="rounded-base border-2 border-border bg-background/60 p-3">
              <p className="font-heading">1. Copy Broadcast ID</p>
              <p className="mt-0.5 text-foreground/70">
                Isolated from 1-to-1 IDs.
              </p>
            </div>
            <div className="rounded-base border-2 border-border bg-background/60 p-3">
              <p className="font-heading">2. Friends join</p>
              <p className="mt-0.5 text-foreground/70">
                Paste ID in Join Broadcast.
              </p>
            </div>
            <div className="rounded-base border-2 border-border bg-background/60 p-3">
              <p className="font-heading">3. Allow nodes</p>
              <p className="mt-0.5 text-foreground/70">
                All see Connected devices.
              </p>
            </div>
            <div className="rounded-base border-2 border-border bg-background/60 p-3">
              <p className="font-heading">4. Send to all</p>
              <p className="mt-0.5 text-foreground/70">
                Receive-only for listeners.
              </p>
            </div>
          </div>

          <div className="space-y-2 border-t-2 border-border pt-5">
            <h3 className="text-base font-heading">Join by QR scan</h3>
            <p className="text-sm text-foreground/70">
              Share the invite link or QR code — each device scans it, the host
              taps Allow, and everyone receives files together.
            </p>
            <div className="overflow-hidden rounded-base border-2 border-border bg-[#dff7ec] p-3 shadow-shadow">
              <img
                src="/scan-guide-animated.svg"
                alt="Four steps to join a broadcast by scanning a QR code"
                className="h-auto w-full object-contain"
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
