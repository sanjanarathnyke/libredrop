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
          <h1 className="text-2xl font-heading">Privacy Policy</h1>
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
            <strong>No accounts, no file storage.</strong> LibreDrop (hosted at{" "}
            <a
              href="https://v0-libredrop-site.vercel.app/"
              className="underline underline-offset-4"
            >
              https://v0-libredrop-site.vercel.app/
            </a>
            ) does not require registration and does not store your files on any
            server. Files are transferred directly between connected browsers
            using WebRTC in both 1-to-1 File sharing and Broadcast mode.
          </p>
          <p>
            <strong>No IP address collection by the site.</strong> LibreDrop
            itself does not log, store, or transmit your IP address to any
            database or tracking service.
          </p>
          <p>
            <strong>Signaling &amp; WebRTC pairing.</strong> To establish a
            peer-to-peer connection, the PeerJS signaling server handles
            temporary 6-character session IDs and WebRTC handshake metadata
            needed to pair devices.
          </p>
          <p>
            <strong>Encrypted relays.</strong> When a direct peer-to-peer
            connection cannot be established on restrictive networks, a TURN
            relay server may carry the DTLS-encrypted WebRTC data between
            devices in real time without storing files.
          </p>
          <p>
            <strong>Future changes.</strong> If analytics, ads, or additional
            third-party services are added in the future, this privacy policy
            will be updated to describe what data they collect.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
