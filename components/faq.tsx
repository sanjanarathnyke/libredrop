"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const FAQ_ITEMS = [
  {
    id: "how",
    question: "How are files shared?",
    answer:
      "Directly between browsers using WebRTC data channels — peer-to-peer with end-to-end DTLS encryption.",
  },
  {
    id: "broadcast",
    question: "What is Broadcast mode and how is it different from File sharing?",
    answer:
      "File sharing connects two devices 1-to-1 where both can send files. Broadcast lets one Host send files to multiple connected devices at once in receive-only mode. Broadcast IDs are strictly isolated from 1-to-1 Share IDs so they cannot cross-connect.",
  },
  {
    id: "lobby",
    question: "What is a Lobby and who can see my IP address?",
    answer:
      "A Lobby is a small invite-only room (up to 8 guests plus the host) where everyone can send files and notes to everyone else. The host approves each member once. Lobby members connect directly to each other, so they can see each other's public IP addresses — only invite people you trust. The lobby and its activity feed disappear when the host ends it.",
  },
  {
    id: "stored",
    question: "Are files stored anywhere?",
    answer:
      "No. LibreDrop never uploads or stores your files on a server. On strict networks or mobile data, encrypted chunks pass through a TURN relay in real time without being saved.",
  },
  {
    id: "account",
    question: "Do I need an account?",
    answer:
      "No. Open LibreDrop, share your 6-character ID, Broadcast ID, or Lobby ID, tap Allow, and start sending files immediately.",
  },
  {
    id: "limit",
    question: "What is the file size limit?",
    answer:
      "Up to 100 MB per file. Keep both browser pages open until the transfer finishes.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="w-full scroll-mt-6 space-y-4">
      <h2 className="text-xl font-heading">Frequently asked questions</h2>
      <Accordion className="w-full space-y-2.5">
        {FAQ_ITEMS.map((item) => (
          <AccordionItem key={item.id} value={item.id}>
            <AccordionTrigger className="bg-secondary-background text-foreground">
              {item.question}
            </AccordionTrigger>
            <AccordionContent>{item.answer}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
