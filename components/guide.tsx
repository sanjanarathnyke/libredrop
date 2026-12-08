import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Laptop,
  Radio,
  Send,
  Smartphone,
  Users,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const P2P_STEPS = [
  {
    step: "1",
    title: "Open LibreDrop on both devices",
    description:
      "You and your friend each open LibreDrop. Every browser gets its own 6-character Share ID.",
    Icon: Copy,
    badgeClass: "bg-[#fbd24c]",
  },
  {
    step: "2",
    title: "Paste friend's ID & request",
    description:
      "Your friend copies their ID and sends it to you. Open the Enter ID tab, paste it, and tap Request connection.",
    Icon: ClipboardPaste,
    badgeClass: "bg-[#5bc0ff]",
  },
  {
    step: "3",
    title: "Friend taps Allow",
    description:
      "Your friend sees an incoming permission popup with your ID and taps Allow to unlock the session.",
    Icon: CheckCircle2,
    badgeClass: "bg-main",
  },
  {
    step: "4",
    title: "Send files directly",
    description:
      "Drop or select images, videos, or documents. Data streams peer-to-peer over WebRTC with zero server storage.",
    Icon: Send,
    badgeClass: "bg-[#c4b5fd]",
  },
];

const BROADCAST_STEPS = [
  {
    step: "1",
    title: "Open Broadcast & share your Broadcast ID",
    description:
      "Go to Broadcast in the sidebar. Copy your 6-character Broadcast ID (isolated from 1-to-1 Share IDs).",
    Icon: Radio,
    badgeClass: "bg-[#fbd24c]",
  },
  {
    step: "2",
    title: "Listeners join with your Broadcast ID",
    description:
      "Multiple friends open Broadcast -> Join Broadcast, paste your Broadcast ID, and tap Join broadcast.",
    Icon: Users,
    badgeClass: "bg-[#5bc0ff]",
  },
  {
    step: "3",
    title: "Allow each device",
    description:
      "Tap Allow on each incoming request. Both you and your listeners see the live Connected devices list.",
    Icon: CheckCircle2,
    badgeClass: "bg-main",
  },
  {
    step: "4",
    title: "Send to all at once",
    description:
      "Drop or select files in Send to all. Every approved listener receives the file in receive-only mode.",
    Icon: Send,
    badgeClass: "bg-[#c4b5fd]",
  },
];

export function Guide() {
  return (
    <section id="guide" className="w-full scroll-mt-6 space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-heading tracking-tight sm:text-4xl">
          How to share
        </h1>
        <p className="text-sm text-foreground/75">
          Direct 1-to-1 peer-to-peer sharing and 1-to-many Broadcast mode.
        </p>
      </div>

      {/* Section 1: 1-to-1 P2P */}
      <div className="space-y-4">
        <h2 className="text-xl font-heading">1. File sharing (1-to-1 P2P)</h2>

        <Card className="w-full gap-0 bg-secondary-background py-0">
          <CardContent className="p-5 sm:p-6">
            <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
              <div className="flex w-full items-center gap-3 rounded-base border-2 border-border bg-background/70 p-3.5 sm:w-auto sm:flex-1">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground">
                  <Laptop className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-heading uppercase tracking-wider text-foreground/65">
                    Node A · Sender
                  </p>
                  <p className="truncate text-sm font-heading">
                    Pastes Node B&apos;s ID &amp; sends
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2 rounded-full border-2 border-border bg-[#fbd24c] px-3.5 py-1.5 text-xs font-heading">
                <ArrowLeftRight className="size-3.5" />
                <span>WebRTC P2P</span>
                <ArrowRight className="hidden size-3.5 sm:inline" />
              </div>

              <div className="flex w-full items-center gap-3 rounded-base border-2 border-border bg-background/70 p-3.5 sm:w-auto sm:flex-1">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-base border-2 border-border bg-[#5bc0ff] text-foreground">
                  <Smartphone className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-heading uppercase tracking-wider text-foreground/65">
                    Node B · Receiver
                  </p>
                  <p className="truncate text-sm font-heading">
                    Taps Allow &amp; saves file
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {P2P_STEPS.map(({ step, title, description, Icon, badgeClass }) => (
            <Card key={step} className="w-full gap-0 bg-secondary-background py-0">
              <CardContent className="flex items-start gap-3.5 p-5">
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-base border-2 border-border font-heading text-sm text-foreground ${badgeClass}`}
                >
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-heading leading-snug">
                    {step}. {title}
                  </p>
                  <p className="text-xs leading-relaxed text-foreground/75">
                    {description}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Section 2: Broadcast (1-to-Many) */}
      <div className="space-y-4">
        <h2 className="text-xl font-heading">2. Broadcast (1-to-Many)</h2>

        <Card className="w-full gap-0 bg-secondary-background py-0">
          <CardContent className="p-5 sm:p-6">
            <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
              <div className="flex w-full items-center gap-3 rounded-base border-2 border-border bg-background/70 p-3.5 sm:w-auto sm:flex-1">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground">
                  <Radio className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-heading uppercase tracking-wider text-foreground/65">
                    Host · Broadcaster
                  </p>
                  <p className="truncate text-sm font-heading">
                    Shares Broadcast ID &amp; sends to all
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2 rounded-full border-2 border-border bg-[#fbd24c] px-3.5 py-1.5 text-xs font-heading">
                <ArrowRight className="size-3.5" />
                <span>1-to-Many P2P</span>
              </div>

              <div className="flex w-full items-center gap-3 rounded-base border-2 border-border bg-background/70 p-3.5 sm:w-auto sm:flex-1">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-base border-2 border-border bg-[#c4b5fd] text-foreground">
                  <Users className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-heading uppercase tracking-wider text-foreground/65">
                    Listeners · Nodes 1..N
                  </p>
                  <p className="truncate text-sm font-heading">
                    Join in receive-only mode
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {BROADCAST_STEPS.map(({ step, title, description, Icon, badgeClass }) => (
            <Card key={step} className="w-full gap-0 bg-secondary-background py-0">
              <CardContent className="flex items-start gap-3.5 p-5">
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-base border-2 border-border font-heading text-sm text-foreground ${badgeClass}`}
                >
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-heading leading-snug">
                    {step}. {title}
                  </p>
                  <p className="text-xs leading-relaxed text-foreground/75">
                    {description}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
