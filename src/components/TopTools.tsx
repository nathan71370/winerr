"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { createTheme, type LangStore } from "@azrodorza/inkrr";
import { LangToggle, ThemeToggle } from "@azrodorza/inkrr/react";
import { LANG_COOKIE } from "@/i18n/dict";
import { useLang } from "@/i18n/client";

const theme = createTheme("winerr");

/** Header tools: language and light/dark. */
export function TopTools() {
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
      <LangToggle lang={store} />
      <ThemeToggle theme={theme} lang={lang} />
    </div>
  );
}
