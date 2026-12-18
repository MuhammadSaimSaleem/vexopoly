import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter, Fira_Sans_Extra_Condensed } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PlayerProvider } from "@/components/contexts/PlayerContext";

const inter = Inter({subsets:['latin'],variable:'--font-sans'});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const firaCondensed = Fira_Sans_Extra_Condensed({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"], // Required for non-variable fonts
  variable: "--font-fira-condensed",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Vexopoly",
  description: "Rule the economy",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={cn("h-full", "antialiased", geistSans.variable, geistMono.variable, "font-sans", inter.variable, firaCondensed.variable)}
    >
      <body className="min-h-full flex flex-col">
        <PlayerProvider>
          <TooltipProvider>{children}</TooltipProvider>
        </PlayerProvider>
        <Toaster/>
        </body>
    </html>
  );
}
