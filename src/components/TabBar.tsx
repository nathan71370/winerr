"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Bottom tab bar, shown on phones only (see `.tabbar` in globals.css). On
// desktop the pages keep their own header links.
const HIDDEN_ON = ["/auth-error", "/forbidden", "/login"];

export function TabBar() {
  const path = usePathname() ?? "";
  if (HIDDEN_ON.some((p) => path.startsWith(p))) return null;

  const current = (match: (p: string) => boolean) => (match(path) ? "page" : undefined);

  return (
    <nav className="tabbar" aria-label="Navigation principale">
      <Link href="/cellar" aria-current={current((p) => p === "/cellar" || /^\/cellar\/[^/]+\/edit/.test(p) || p.startsWith("/wine/"))}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
          <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />
        </svg>
        <span>Liste</span>
      </Link>
      <Link href="/cave" aria-current={current((p) => p.startsWith("/cave"))}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" aria-hidden>
          <path d="M4 8l8-4 8 4v10l-8 4-8-4z" /><path d="M4 8l8 4 8-4M12 12v10" />
        </svg>
        <span>Cave</span>
      </Link>
      <Link href="/cellar/add" className="tab-add" aria-current={current((p) => p === "/cellar/add")}>
        <span aria-hidden>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
        </span>
        <span>Ajouter</span>
      </Link>
      <Link href="/settings" aria-current={current((p) => p.startsWith("/settings"))}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </svg>
        <span>Réglages</span>
      </Link>
    </nav>
  );
}
