"use client";

import { createContext, useContext } from "react";
import { DICTS, type Dict, type Lang } from "./dict";

// Only the language crosses the server/client boundary: the dictionary holds
// functions (plurals), which cannot be passed as props.
const LangContext = createContext<Lang>("en");

export function I18nProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export const useLang = (): Lang => useContext(LangContext);
export const useT = (): Dict => DICTS[useContext(LangContext)];
