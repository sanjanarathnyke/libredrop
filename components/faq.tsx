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
    id: "stored",
    question: "Are files stored anywhere?",
    answer:
      "No. LibreDrop never uploads or stores your files on a server. On strict networks or mobile data, encrypted chunks pass directly through a TURN relay in real time.",
  },
  {
    id: "account",
    question: "Do I need an account?",
    answer:
      "No. Open LibreDrop, scan the QR code or enter the 6-character Share ID, and start sending files immediately.",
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
