import type { Metadata } from "next";
import { MobileSectionNav, Sidebar } from "@/components/sidebar";
import { Guide } from "@/components/guide";
import { Footer } from "@/components/footer";

export const metadata: Metadata = {
  title: "Guide — LibreDrop",
};

export default function GuidePage() {
  return (
    <div className="flex min-h-screen w-full flex-1 bg-background">
      <Sidebar active="guide" />

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileSectionNav active="guide" />

        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between gap-10 px-5 py-8 sm:px-10 sm:py-9">
          <Guide />
          <Footer />
        </main>
      </div>
    </div>
  );
}
