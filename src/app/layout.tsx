import type { Metadata, Viewport } from "next";
import { Footer, Header } from "@/components/ui";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "QueueLess — Less Waiting. Better Service.", template: "%s · QueueLess" },
  description:
    "Join queues remotely, track your position live and arrive when it is your turn. Queue management for clinics, banks, telecom centres, government offices and universities in Nigeria.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0f766e" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-NG" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
          Skip to content
        </a>
        <Header />
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
