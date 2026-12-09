import type { Metadata } from "next";
import { Suspense } from "react";
import { MobileSectionNav, Sidebar } from "@/components/sidebar";
import { LobbyBox } from "@/components/lobby-box";
import { Footer } from "@/components/footer";

export const metadata: Metadata = {
  title: "Lobby — LibreDrop",
  description:
    "A temporary lobby where everyone can send files and notes to everyone else.",
};

export default function LobbyPage() {
  return (
    <div className="flex min-h-screen w-full flex-1 bg-background">
      <Sidebar active="lobby" />

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileSectionNav active="lobby" />

        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between gap-10 px-5 py-8 sm:px-10 sm:py-9">
          <section id="lobby" className="space-y-6">
            <div className="space-y-1.5">
              <h1 className="text-3xl font-heading tracking-tight text-foreground sm:text-4xl">
                Lobby
              </h1>
              <p className="text-sm text-foreground/70">
                Everyone in the lobby can send files and notes to everyone else.
              </p>
            </div>

            <Suspense
              fallback={
                <div className="w-full rounded-base border-2 border-border bg-secondary-background p-8 text-center shadow-shadow">
                  Loading session...
                </div>
              }
            >
              <LobbyBox />
            </Suspense>
          </section>

          <Footer />
        </main>
      </div>
    </div>
  );
}
