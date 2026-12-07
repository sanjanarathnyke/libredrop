import { Suspense } from "react";
import { MobileSectionNav, Sidebar } from "@/components/sidebar";
import { ShareBox } from "@/components/share-box";
import { Faq } from "@/components/faq";
import { Footer } from "@/components/footer";

export default function HomePage() {
  return (
    <div className="flex min-h-screen w-full flex-1 bg-background">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileSectionNav />

        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-5 py-8 sm:px-10 sm:py-9">
          <section id="sharing" className="scroll-mt-6 space-y-6">
            <div className="space-y-1.5">
              <h1 className="text-4xl font-heading tracking-tight text-foreground">
                File sharing
              </h1>
              <p className="text-sm text-foreground/70">
                Send files directly between browsers: laptop, phone, anywhere.
              </p>
            </div>

            <Suspense
              fallback={
                <div className="w-full rounded-base border-2 border-border bg-secondary-background p-8 text-center shadow-shadow">
                  Loading session...
                </div>
              }
            >
              <ShareBox />
            </Suspense>
          </section>

          <Faq />

          <Footer />
        </main>
      </div>
    </div>
  );
}
