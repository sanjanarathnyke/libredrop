import Link from "next/link";

export function Footer() {
  return (
    <footer className="flex w-full flex-wrap items-center justify-between gap-4 border-t-2 border-border pt-6 text-xs text-foreground/75">
      <span className="font-heading">&copy; 2026 LibreDrop · MIT License</span>
      <div className="flex flex-wrap items-center gap-5">
        <Link
          href="/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="font-heading underline underline-offset-4 hover:text-main"
        >
          Privacy
        </Link>
        <Link
          href="/terms"
          target="_blank"
          rel="noopener noreferrer"
          className="font-heading underline underline-offset-4 hover:text-main"
        >
          Terms
        </Link>
        <a
          href="https://github.com"
          target="_blank"
          rel="noopener noreferrer"
          className="font-heading underline underline-offset-4 hover:text-main"
        >
          GitHub
        </a>
      </div>
    </footer>
  );
}
