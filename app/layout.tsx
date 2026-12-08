import type { Metadata } from "next";
import { Geist_Mono, Nunito, Syne } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const nunito = Nunito({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const plantitoBrand = Syne({
  variable: "--font-plantito-brand",
  subsets: ["latin"],
  weight: ["600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "Plantito",
    template: "%s · Plantito",
  },
  description:
    "Plantito is a plan-and-wallet app—deposit funds, start timed growth plans, claim harvests to Earnings, and withdraw with a clear transaction trail.",
  applicationName: "Plantito",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${nunito.variable} ${geistMono.variable} ${plantitoBrand.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
