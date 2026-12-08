"use client";

// Light or dark. With no choice made, the device decides; a choice is kept on
// this device. The same computation runs inline in the root layout before the
// first paint, so the wrong colour never flashes.
import { useEffect, useState } from "react";

export type Theme = "light" | "dark";
import { THEME_KEY } from "./inline";
const PAPER: Record<Theme, string> = { light: "#ffffff", dark: "#000000" };
const EVENT = "winerr-theme";

export function resolveTheme(stored: string | null, systemDark: boolean): Theme {
  return stored === "light" || stored === "dark" ? stored : systemDark ? "dark" : "light";
}

/** Radius of the circle that, starting at (x, y), covers the whole window. */
export const revealRadius = (x: number, y: number, w: number, h: number): number => Math.hypot(Math.max(x, w - x), Math.max(y, h - y));

const stored = (): string | null => { try { return localStorage.getItem(THEME_KEY); } catch { return null; } };
const current = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

function apply(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  // The browser or phone bar takes the background colour.
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", PAPER[theme]));
  window.dispatchEvent(new Event(EVENT));
}

/** Switches theme. The new colour spreads as a circle from the button, unless the browser cannot or the person asked for less motion. */
export function switchTheme(theme: Theme, from?: { x: number; y: number }): void {
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* private browsing: the choice lasts until reload */ }
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || calm || !from) { apply(theme); return; }
  const r = revealRadius(from.x, from.y, window.innerWidth, window.innerHeight);
  const root = document.documentElement;
  root.classList.add("theme-switching");
  const t = document.startViewTransition(() => apply(theme));
  t.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${from.x}px ${from.y}px)`, `circle(${r}px at ${from.x}px ${from.y}px)`] },
      { duration: 620, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" },
    );
  }).catch(() => {});
  t.finished.finally(() => root.classList.remove("theme-switching"));
}

/** The theme on screen, kept current; follows the device until a choice is made. */
export function useTheme(): Theme | null {
  // null until mounted: the server cannot know the theme, and guessing would mismatch on hydration.
  const [theme, setTheme] = useState<Theme | null>(null);
  useEffect(() => {
    const onChange = () => setTheme(current());
    onChange();
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystem = () => { if (stored() !== "light" && stored() !== "dark") apply(resolveTheme(null, mq.matches)); };
    window.addEventListener(EVENT, onChange);
    mq.addEventListener("change", onSystem);
    return () => { window.removeEventListener(EVENT, onChange); mq.removeEventListener("change", onSystem); };
  }, []);
  return theme;
}
