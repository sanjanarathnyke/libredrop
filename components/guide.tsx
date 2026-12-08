import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Laptop,
  Send,
  Smartphone,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const STEPS = [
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

export function Guide() {
  return (
    <section id="guide" className="w-full scroll-mt-6 space-y-5">
      <div className="space-y-1">
        <h2 className="text-2xl font-heading">How to share</h2>
        <p className="text-sm text-foreground/75">
          Direct two-device transfer in four simple steps.
        </p>
      </div>

      {/* Two-node diagram */}
      <Card className="w-full gap-0 bg-secondary-background py-0">
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            {/* Node A: Sender */}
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

            {/* Connection arrow */}
            <div className="flex shrink-0 items-center gap-2 rounded-full border-2 border-border bg-[#fbd24c] px-3.5 py-1.5 text-xs font-heading">
              <ArrowLeftRight className="size-3.5" />
              <span>WebRTC P2P</span>
              <ArrowRight className="hidden size-3.5 sm:inline" />
            </div>

            {/* Node B: Receiver */}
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

      {/* Step-by-step grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {STEPS.map(({ step, title, description, Icon, badgeClass }) => (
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
    </section>
  );
}
