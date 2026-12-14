import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { PeerProvider } from "@/components/peer-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LibreDrop — Browser-to-browser file sharing",
  description:
    "Send files directly between browsers. No login, no database, no file storage.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full scroll-smooth antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col bg-background text-foreground font-base"
      >
        <Suspense
          fallback={
            <div className="flex min-h-screen w-full flex-1 items-center justify-center bg-background px-5 py-12">
              <div className="w-full max-w-md rounded-base border-2 border-border bg-secondary-background p-8 text-center shadow-shadow">
                Preparing session…
              </div>
            </div>
          }
        >
          <PeerProvider>{children}</PeerProvider>
        </Suspense>
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
