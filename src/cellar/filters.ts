import { drinkStatus } from "./drink-status";
import { normalize } from "@/lib/normalize";

export type CellarBottle = {
  itemId: string;
  producer: string | null;
  cuvee: string | null;
  vintage: number | null;
  region: string | null;
  color: string | null;
  quantity: number;
  purchasePrice: string | null;
  status: "in_cellar" | "drunk";
  drinkFrom: number | null;
  drinkTo: number | null;
  rating: string | null;
  wineId: string;
  purchaseDate: string | null;
  grapes?: string | null;
};

export type CellarParams = {
  /** Free text over producer, cuvée, region and grapes; accents and case ignored. */
  q?: string;
  color?: string;
  region?: string;
  status?: "in_cellar" | "drunk";
  sort?: "name" | "vintage" | "drink" | "recent" | "price" | "rating";
  window?: "young" | "ready" | "soon" | "past";
  currentYear?: number;
};

// Pure filter + sort over the user's bottles. Defaults: in-cellar, newest-first.
export function filterAndSort<T extends CellarBottle>(rows: T[], params: CellarParams): T[] {
  const status = params.status ?? "in_cellar";
  let out = rows.filter((b) => b.status === status);
  const needle = normalize(params.q);
  if (needle) out = out.filter((b) => normalize(`${b.producer ?? ""} ${b.cuvee ?? ""} ${b.region ?? ""} ${b.grapes ?? ""} ${b.vintage ?? ""}`).includes(needle));
  if (params.color) out = out.filter((b) => b.color === params.color);
  if (params.region) out = out.filter((b) => b.region === params.region);
  if (params.window) {
    const year = params.currentYear ?? new Date().getFullYear();
    out = out.filter((b) => drinkStatus(b.drinkFrom, b.drinkTo, year)?.key === params.window);
  }

  const sort = params.sort ?? "recent";
  const cmp: Record<string, (a: T, b: T) => number> = {
    name: (a, b) => (a.producer ?? "").localeCompare(b.producer ?? ""),
    vintage: (a, b) => (a.vintage ?? 0) - (b.vintage ?? 0),
    drink: (a, b) => (a.drinkTo ?? 9999) - (b.drinkTo ?? 9999),
    price: (a, b) => Number(b.purchasePrice ?? 0) - Number(a.purchasePrice ?? 0),
    recent: (a, b) => (b.purchaseDate ?? "").localeCompare(a.purchaseDate ?? ""),
    rating: (a, b) => Number(b.rating ?? -1) - Number(a.rating ?? -1),
  };
  return [...out].sort(cmp[sort] ?? cmp.recent);
}

// Distinct filterable values present in the user's bottles.
export function filterOptions(rows: CellarBottle[]): { regions: string[]; colors: string[] } {
  const regions = new Set<string>();
  const colors = new Set<string>();
  for (const b of rows) {
    if (b.region) regions.add(b.region);
    if (b.color) colors.add(b.color);
  }
  return { regions: [...regions], colors: [...colors] };
}
