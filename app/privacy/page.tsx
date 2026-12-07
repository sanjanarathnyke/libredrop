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
            <strong>No accounts, no file storage.</strong> LibreDrop does not
            require registration and does not store your files on any server.
            Files are transferred directly between connected browsers using
            WebRTC.
          </p>
          <p>
            <strong>Signaling server.</strong> To establish a connection, the
            PeerJS signaling server handles temporary connection IDs and basic
            network information needed to pair devices.
          </p>
          <p>
            <strong>IP addresses.</strong> Because WebRTC connects browsers
            directly, connected devices may see each other&apos;s IP address.
            Only accept connections from people or devices you trust.
          </p>
          <p>
            <strong>Encrypted relays.</strong> When a direct peer-to-peer
            connection cannot be established on restrictive networks, a TURN
            relay server may carry the WebRTC-encrypted data between devices in
            real time without storing files.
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
