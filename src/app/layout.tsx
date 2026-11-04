import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaRegister } from "@/components/PwaRegister";
import { TabBar } from "@/components/TabBar";

export const metadata: Metadata = {
  title: "Winerr",
  description: "Suivi de cave à vin",
  applicationName: "Winerr",
  appleWebApp: { capable: true, title: "Winerr", statusBarStyle: "default" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f7f5f0" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        {/* crossOrigin=use-credentials : le manifest est récupéré avec les cookies,
            sinon le proxy d'auth le redirigerait vers le login. */}
        <link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" />
      </head>
      <body>
        {children}
        <TabBar />
        <PwaRegister />
      </body>
    </html>
  );
}
