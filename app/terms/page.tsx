import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Terms of Use — LibreDrop",
};

export default function TermsPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground shadow-shadow">
            <ArrowLeftRight className="size-5 stroke-[2.5]" />
          </span>
          <h1 className="text-2xl font-heading">Terms of Use</h1>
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
            <strong>Use responsibly.</strong> You are solely responsible for
            the files you share and receive through LibreDrop (
            <a
              href="https://v0-libredrop-site.vercel.app/"
              className="underline underline-offset-4"
            >
              https://v0-libredrop-site.vercel.app/
            </a>
            ) in both 1-to-1 File sharing and Broadcast mode. Do not use the
            service to transfer unlawful, harmful, or infringing content.
          </p>
          <p>
            <strong>No warranty.</strong> LibreDrop is provided &ldquo;as
            is&rdquo; without warranties of any kind. Transfers depend on
            browser support and network conditions, and may be interrupted if
            either page is closed.
          </p>
          <p>
            <strong>Limits &amp; permissions.</strong> Individual files are
            limited to 100 MB. Only allow connections from devices and IDs you
            trust.
          </p>
          <p>
            <strong>License.</strong> LibreDrop is open-source software
            released under the MIT License.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
