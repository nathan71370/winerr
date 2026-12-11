import type { Metadata, Viewport } from "next";
import "./globals.css";
import { InlineScript } from "@/components/InlineScript";
import { PwaRegister } from "@/components/PwaRegister";
import { I18nProvider } from "@/i18n/client";
import { getLang } from "@/i18n/server";
import { bootScript } from "@azrodorza/inkrr";

export const metadata: Metadata = {
  title: "Winerr",
  description: "Wine cellar tracking",
  applicationName: "Winerr",
  appleWebApp: { capable: true, title: "Winerr", statusBarStyle: "default" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffffff" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    // suppressHydrationWarning: the inline script below sets data-theme before React loads.
    <html lang={lang} suppressHydrationWarning>
      <head>
        {/* crossOrigin=use-credentials: the manifest is fetched with cookies,
            otherwise the sign-in proxy would redirect it to the login page. */}
        <link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" />
        {/* Theme only: the language comes from a cookie, read on the server. */}
        <InlineScript html={bootScript("winerr", { lang: false })} />
      </head>
      <body>
        <I18nProvider lang={lang}>{children}</I18nProvider>
        <PwaRegister />
      </body>
    </html>
  );
}
