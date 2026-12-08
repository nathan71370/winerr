"use client";

import { useRouter } from "next/navigation";
import { LANG_COOKIE } from "@/i18n/dict";
import { useLang, useT } from "@/i18n/client";
import { switchTheme, useTheme } from "@/theme/theme";

/** Header tools: language and light/dark. */
export function TopTools() {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const theme = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <div className="top-tools">
      <button
        type="button" className="lang-toggle" aria-label={t.tools.lang} title={t.tools.lang}
        onClick={() => {
          document.cookie = `${LANG_COOKIE}=${lang === "fr" ? "en" : "fr"}; path=/; max-age=31536000; samesite=lax`;
          router.refresh();
        }}
      >
        {t.tools.langCode}
      </button>
      {/* The sun loses its rays and gets bitten into a moon. */}
      <button
        type="button" className="theme-toggle" data-theme-now={theme ?? undefined}
        aria-label={next === "dark" ? t.tools.toDark : t.tools.toLight} title={next === "dark" ? t.tools.toDark : t.tools.toLight}
        onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          switchTheme(next, { x: b.left + b.width / 2, y: b.top + b.height / 2 });
        }}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <mask id="theme-bite">
            <rect width="24" height="24" fill="#fff" />
            <circle className="theme-bite" cx="24" cy="4" r="7" fill="#000" />
          </mask>
          <circle className="theme-disc" cx="12" cy="12" r="5" fill="currentColor" mask="url(#theme-bite)" />
          <g className="theme-rays" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
          </g>
        </svg>
      </button>
    </div>
  );
}
