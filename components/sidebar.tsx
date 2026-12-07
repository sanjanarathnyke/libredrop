"use client";

import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";

type NavSection = "sharing" | "transfers" | "faq";

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  href: string;
}[] = [
  { id: "sharing", label: "File sharing", href: "#sharing" },
  { id: "transfers", label: "Transfers", href: "#transfers" },
  { id: "faq", label: "FAQ", href: "#faq" },
];

export function LibreDropLogo() {
  return (
    <a href="#sharing" className="inline-flex items-center gap-2">
      <ArrowLeftRight className="size-5 shrink-0 stroke-[2.75] text-foreground" />
      <span className="text-2xl font-heading tracking-tight text-foreground">
        LibreDrop
      </span>
    </a>
  );
}

export function Sidebar() {
  const [active, setActive] = useState<NavSection>("sharing");

  return (
    <aside className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-56 md:shrink-0 md:flex-col md:border-r-2 md:border-border md:bg-secondary-background md:px-4 md:py-6">
      <div className="px-2 pb-7">
        <LibreDropLogo />
      </div>

      <nav aria-label="Main navigation" className="flex flex-col gap-2">
        {NAV_ITEMS.map(({ id, label, href }) => {
          const isActive = active === id;
          return (
            <a
              key={id}
              href={href}
              onClick={() => setActive(id)}
              className={`flex h-11 items-center rounded-base px-4 text-sm font-heading transition-all ${
                isActive
                  ? "border-2 border-border bg-main text-main-foreground shadow-shadow"
                  : "border-2 border-transparent text-foreground hover:bg-background/60"
              }`}
            >
              {label}
            </a>
          );
        })}
      </nav>

      <div className="mt-auto pt-6">
        <div className="rounded-base border-2 border-border bg-secondary-background px-4 py-3.5 shadow-shadow">
          <p className="text-sm font-heading leading-snug text-foreground">
            Private &amp; secure
          </p>
          <p className="mt-0.5 text-xs text-foreground/65">
            No accounts. No storage.
          </p>
        </div>
      </div>
    </aside>
  );
}

export function MobileSectionNav() {
  const [active, setActive] = useState<NavSection>("sharing");

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-border bg-secondary-background px-4 py-3 md:hidden">
      <LibreDropLogo />
      <nav aria-label="Mobile section navigation" className="flex gap-1.5">
        {NAV_ITEMS.map(({ id, label, href }) => {
          const isActive = active === id;
          return (
            <a
              key={id}
              href={href}
              onClick={() => setActive(id)}
              className={`flex h-8 items-center rounded-base px-2.5 text-xs font-heading transition-all ${
                isActive
                  ? "border-2 border-border bg-main text-main-foreground shadow-[2px_2px_0px_0px_#000]"
                  : "border-2 border-transparent text-foreground/80"
              }`}
            >
              {label}
            </a>
          );
        })}
      </nav>
    </header>
  );
}
