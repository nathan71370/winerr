"use client";

import { createContext, useContext, useMemo } from "react";
import { useRouter } from "next/navigation";
import { createTheme, type LangStore } from "@azrodorza/inkrr";
import { HomeLink, LangToggle, ThemeToggle } from "@azrodorza/inkrr/react";
import { LANG_COOKIE } from "@/i18n/dict";
import { useLang } from "@/i18n/client";

const theme = createTheme("winerr");

const HomeUrl = createContext<string | null>(null);

/** Hands the server's `HOME_URL` to the header tools of the pages below. */
export function HomeUrlProvider({ href, children }: { href: string | null; children: React.ReactNode }) {
  return <HomeUrl.Provider value={href}>{children}</HomeUrl.Provider>;
}

/** Header tools: home (when the server has a `HOME_URL`), language and light/dark. */
export function TopTools() {
  const homeHref = useContext(HomeUrl);
  const lang = useLang();
  const router = useRouter();
  // The language lives in a cookie so the server renders in it: switching
  // writes the cookie and asks the server for the page again.
  const store = useMemo<LangStore>(() => ({
    get: () => lang,
    set(next) {
      document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
      router.refresh();
    },
    subscribe: () => () => {},
  }), [lang, router]);
  return (
    <div className="top-tools">
      {homeHref && <HomeLink href={homeHref} lang={lang} />}
      <LangToggle lang={store} />
      <ThemeToggle theme={theme} lang={lang} />
    </div>
  );
}
