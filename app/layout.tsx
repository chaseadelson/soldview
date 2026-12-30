import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import DemoBanner from "@/components/DemoBanner";
import ChromeGate from "@/components/ChromeGate";
import { platformConfig } from "@/lib/config";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
/* Serif display face for headings, greetings and the wordmark (v3.0
   green theme, from the owner's mockups). */
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: `${platformConfig.brand.name} — ${platformConfig.brand.tagline}`,
  description:
    "The marketplace for real-estate sign installation. Agents find verified local installers, book in minutes, and get photo proof on every job.",
  // Installable web app (see app/manifest.ts): home-screen name + icon
  // on iOS, standalone window, no browser chrome in the field.
  appleWebApp: {
    capable: true,
    title: "Soldview",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Cover the notch so the standalone app uses the full iPhone screen;
  // themeColor tints the browser/status chrome forest.
  viewportFit: "cover",
  themeColor: platformConfig.brand.primary,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable}`}>
      <body className="min-h-screen bg-cream">
        <ChromeGate
          header={
            <>
              <Header />
              <DemoBanner />
            </>
          }
          footer={
            <footer className="border-t border-line mt-16">
              <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-forest/60 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p>
                  <span className="font-display text-base font-semibold text-forest">
                    {platformConfig.brand.name}
                  </span>{" "}
                  — {platformConfig.brand.tagline}
                </p>
                <p>Prototype pricing — not final</p>
              </div>
            </footer>
          }
        >
          <main>{children}</main>
        </ChromeGate>
      </body>
    </html>
  );
}
