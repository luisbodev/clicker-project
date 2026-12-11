import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import PwaInstall from "@/components/pwa-install";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const deploymentHost =
  process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (deploymentHost ? `https://${deploymentHost}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Clicker",
  title: {
    default: "Clicker — Tu ruta de siempre, mejor compartida",
    template: "%s | Clicker",
  },
  description:
    "Ofrecé un asiento en la ruta que ya hacés o encontrá a alguien que vaya por tu camino. Una demo de viajes compartidos de Lourdes a San Salvador.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Clicker",
  },
  icons: {
    icon: "/favicon.svg",
    apple: "/icons/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    locale: "es_SV",
    siteName: "Clicker",
    title: "Clicker — Tu ruta de siempre, mejor compartida",
    description:
      "Vos ofrecés un asiento. Alguien comparte tu camino. Explorá la demo de carpooling de Lourdes a San Salvador.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Clicker — Compartí el camino",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#12263a",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es-SV"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <PwaInstall className="fixed right-5 bottom-5 z-40" />
      </body>
    </html>
  );
}
