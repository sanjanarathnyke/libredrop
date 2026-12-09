import type { Metadata } from "next";
import { Suspense } from "react";
import { MobileSectionNav, Sidebar } from "@/components/sidebar";
import { BroadcastBox } from "@/components/broadcast-box";
import { Footer } from "@/components/footer";

export const metadata: Metadata = {
  title: "Broadcast — LibreDrop",
};

export default function BroadcastPage() {
  return (
    <div className="flex min-h-screen w-full flex-1 bg-background">
      <Sidebar active="broadcast" />

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileSectionNav active="broadcast" />

        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between gap-10 px-5 py-8 sm:px-10 sm:py-9">
          <section id="broadcast" className="space-y-6">
            <div className="space-y-1.5">
              <h1 className="text-3xl font-heading tracking-tight text-foreground sm:text-4xl">
                Broadcast
              </h1>
              <p className="text-sm text-foreground/70">
                Send files to multiple connected devices at once using an
                isolated Broadcast ID.
              </p>
            </div>

            <Suspense
              fallback={
                <div className="w-full rounded-base border-2 border-border bg-secondary-background p-8 text-center shadow-shadow">
                  Loading session...
                </div>
              }
            >
              <BroadcastBox />
            </Suspense>
          </section>

          <Footer />
        </main>
      </div>
    </div>
  );
}
