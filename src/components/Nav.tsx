"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/i18n/client";

const ICONS = {
  list: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  racks: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M4 12h16M12 4v16" /></>,
  pairing: <><path d="M7 3v6a2 2 0 0 0 4 0V3M9 11v10" /><path d="M14 4h5l-.4 4.5a2.1 2.1 0 0 1-4.2 0zM16.5 10.6V21M14.5 21h4" /></>,
  add: <path d="M12 5v14M5 12h14" />,
  settings: <><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>,
};

/** Side menu on wide screens, bottom tab bar on phones (see `.nav` in globals.css). */
export function Nav() {
  const t = useT();
  const path = usePathname() ?? "";
  const links: { href: string; key: keyof typeof ICONS; on: boolean }[] = [
    { href: "/cellar", key: "list", on: path === "/cellar" || /^\/cellar\/[^/]+\/edit/.test(path) || path.startsWith("/wine/") || path.startsWith("/rebuy") || path.startsWith("/tonight") },
    { href: "/cave", key: "racks", on: path.startsWith("/cave") },
    { href: "/pairing", key: "pairing", on: path.startsWith("/pairing") },
    { href: "/cellar/add", key: "add", on: path === "/cellar/add" },
    { href: "/settings", key: "settings", on: path.startsWith("/settings") },
  ];
  return (
    <nav className="nav" aria-label={t.nav.main}>
      <Link href="/cellar" className="wordmark">Winerr</Link>
      <ul>
        {links.map((l) => (
          <li key={l.href} className={l.key === "add" ? "nav-add" : undefined}>
            <Link href={l.href} aria-current={l.on ? "page" : undefined}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[l.key]}</svg>
              {t.nav[l.key]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
