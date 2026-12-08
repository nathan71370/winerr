import type { Dict } from "@/i18n/dict";

export type DrinkStatus = {
  key: "young" | "ready" | "soon" | "past";
  from: number;
  to: number;
};

// Maps a wine's estimated window against the current year. Returns null when
// the window is incomplete.
export function drinkStatus(
  from: number | null,
  to: number | null,
  currentYear: number,
): DrinkStatus | null {
  if (from == null || to == null) return null;
  const key = currentYear < from ? "young" : currentYear > to ? "past" : currentYear >= to - 1 ? "soon" : "ready";
  return { key, from, to };
}

export function drinkLabel(t: Dict, s: DrinkStatus): string {
  if (s.key === "young") return t.drink.young(s.from);
  if (s.key === "past") return t.drink.past(s.to);
  if (s.key === "soon") return t.drink.soon(s.to);
  return t.drink.ready(s.from, s.to);
}
