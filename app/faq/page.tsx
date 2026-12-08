import type { Metadata } from "next";
import { MobileSectionNav, Sidebar } from "@/components/sidebar";
import { Faq } from "@/components/faq";
import { Footer } from "@/components/footer";

export const metadata: Metadata = {
  title: "FAQ — LibreDrop",
};

export default function FaqPage() {
  return (
    <div className="flex min-h-screen w-full flex-1 bg-background">
      <Sidebar active="faq" />

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileSectionNav active="faq" />

        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between gap-10 px-5 py-8 sm:px-10 sm:py-9">
          <Faq />
          <Footer />
        </main>
      </div>
    </div>
  );
}
