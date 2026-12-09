import Link from "next/link";

export type NavSection = "sharing" | "broadcast" | "lobby" | "guide" | "faq";

const NAV_ITEMS: { id: NavSection; href: string; label: string }[] = [
  { id: "sharing", href: "/", label: "File sharing" },
  { id: "broadcast", href: "/broadcast", label: "Broadcast" },
  { id: "lobby", href: "/lobby", label: "Lobby" },
  { id: "guide", href: "/guide", label: "Guide" },
  { id: "faq", href: "/faq", label: "FAQ" },
];

export function LibreDropLogo() {
  return (
    <Link
      href="/"
      className="group inline-flex items-center gap-2 focus:outline-none"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="size-6 shrink-0 text-foreground"
      >
        <g className="animate-[arrow-left_1.6s_ease-in-out_infinite] motion-reduce:animate-none">
          <path
            d="M19 8H5M5 8L9 4M5 8L9 12"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <g className="animate-[arrow-right_1.6s_ease-in-out_infinite] motion-reduce:animate-none">
          <path
            d="M5 16H19M19 16L15 12M19 16L15 20"
            stroke="#10b981"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
      <span className="whitespace-nowrap text-2xl font-heading tracking-tight">
        <span className="text-[#059669] animate-[logo-color-pulse_3s_ease-in-out_infinite] motion-reduce:animate-none">
          Libre
        </span>
        <span className="text-foreground">Drop</span>
      </span>
    </Link>
  );
}

export function Sidebar({ active = "sharing" }: { active?: NavSection }) {
  return (
    <aside className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-56 md:shrink-0 md:flex-col md:border-r-2 md:border-border md:bg-secondary-background md:px-4 md:py-6">
      <div className="px-2 pb-7">
        <LibreDropLogo />
      </div>

      <nav aria-label="Main navigation" className="flex flex-col gap-2">
        {NAV_ITEMS.map(({ id, href, label }) => {
          const isActive = active === id;
          return (
            <Link
              key={href}
              href={href}
              className={`flex h-11 items-center rounded-base px-4 text-sm font-heading transition-all ${
                isActive
                  ? "border-2 border-border bg-main text-main-foreground shadow-shadow"
                  : "border-2 border-transparent text-foreground hover:bg-background/60"
              }`}
            >
              {label}
            </Link>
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

export function MobileSectionNav({
  active = "sharing",
}: {
  active?: NavSection;
}) {
  return (
    <header className="flex flex-col gap-3 border-b-2 border-border bg-secondary-background px-4 py-3 md:hidden">
      <LibreDropLogo />
      <nav
        aria-label="Mobile navigation"
        className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
      >
        {NAV_ITEMS.map(({ id, href, label }) => {
          const isActive = active === id;
          return (
            <Link
              key={href}
              href={href}
              className={`flex h-8 shrink-0 items-center whitespace-nowrap rounded-base px-2.5 text-xs font-heading transition-all ${
                isActive
                  ? "border-2 border-border bg-main text-main-foreground shadow-[2px_2px_0px_0px_#000]"
                  : "border-2 border-transparent text-foreground/80"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
