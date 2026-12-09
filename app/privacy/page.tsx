import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Privacy Policy — LibreDrop",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground shadow-shadow">
            <ArrowLeftRight className="size-5 stroke-[2.5]" />
          </span>
          <div>
            <h1 className="text-2xl font-heading">Privacy Policy</h1>
            <p className="text-xs text-foreground/65">
              Last updated: December 8, 2026
            </p>
          </div>
        </div>
        <Link
          href="/"
          className={buttonVariants({ variant: "neutral", size: "sm" })}
        >
          Back to LibreDrop
        </Link>
      </div>

      <Card className="bg-secondary-background">
        <CardContent className="space-y-4 p-6 text-sm leading-relaxed">
          <p>
            <strong>No accounts, no storage.</strong> LibreDrop (
            <a
              href="https://v0-libredrop-site.vercel.app/"
              className="underline underline-offset-4"
            >
              https://v0-libredrop-site.vercel.app/
            </a>
            ) does not use cookies, accounts, or databases. Files, file names,
            and transfer history are never stored on any server — session IDs
            exist only while the page is open.
          </p>
          <p>
            <strong>Direct WebRTC &amp; encryption.</strong> Files transfer
            directly between browsers in both 1-to-1 Direct sharing and Broadcast
            mode, encrypted in transit using WebRTC DTLS. When a direct
            connection is blocked by a firewall, a TURN relay forwards the
            DTLS-encrypted chunks in real time without storing them.
          </p>
          <p>
            <strong>IP addresses &amp; third-party services.</strong> LibreDrop
            itself does not log or store IP addresses. However, Vercel
            (hosting), the PeerJS signaling server, and STUN/TURN servers
            process network metadata as part of pairing devices, and connected
            peers may see each other&apos;s IP address over WebRTC.
          </p>
          <p>
            <strong>What peers see.</strong> You only connect after tapping{" "}
            <strong>Allow</strong>. In Broadcast mode, the host and connected
            receivers see the list of connected device IDs. Only share with
            people you trust.
          </p>
          <p>
            <strong>Changes.</strong> If analytics or other third-party services
            are added later, this policy will be updated accordingly.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
