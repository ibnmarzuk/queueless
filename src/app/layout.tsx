import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { Footer, Header } from "@/components/site-chrome";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--f-display", display: "swap", axes: ["opsz"] });
const body = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--f-body", display: "swap" });

export const metadata: Metadata = {
  title: { default: "QueueLess — Less Waiting. Better Service.", template: "%s · QueueLess" },
  description:
    "Join queues remotely, track your position live and arrive when it is your turn. Smart queue management for clinics, banks, telecom centres, government offices and universities in Nigeria.",
  applicationName: "QueueLess",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0e1f17" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-NG" className={`h-full antialiased ${display.variable} ${body.variable}`}>
      <body className="flex min-h-full flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
          Skip to content
        </a>
        <Header />
        <main id="main" className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
