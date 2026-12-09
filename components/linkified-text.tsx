"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { copyText } from "@/lib/clipboard";
import { Link2, Link2Off } from "lucide-react";

const URL_PATTERN = /(https?:\/\/[^\s<>"']+)/gi;

/** Renders plain text with clickable http(s) links. Never interprets HTML. */
export function LinkifiedText({ text }: { text: string }) {
  const parts = text.split(URL_PATTERN);

  return (
    <>
      {parts.map((part, index) => {
        if (index % 2 !== 1) return <span key={index}>{part}</span>;

        let href = part;
        try {
          const url = new URL(part);
          if (url.protocol !== "http:" && url.protocol !== "https:") {
            return <span key={index}>{part}</span>;
          }
          href = url.toString();
        } catch {
          return <span key={index}>{part}</span>;
        }

        return (
          <a
            key={index}
            href={href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="break-all underline underline-offset-2 hover:text-main"
          >
            {part}
          </a>
        );
      })}
    </>
  );
}

export function CopyTextButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <button
      type="button"
      onClick={async () => {
        if (await copyText(text)) {
          setCopied(true);
        } else {
          toast.error("Could not copy text");
        }
      }}
      className="inline-flex items-center gap-1 text-[11px] font-heading text-foreground/60 underline underline-offset-2 hover:text-foreground"
    >
      {copied ? <Link2Off className="size-3" /> : <Link2 className="size-3" />}
      {copied ? "Copied" : label}
    </button>
  );
}
