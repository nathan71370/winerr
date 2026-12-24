// "What do we open": pick a colour and a price not to go over, and a bottle is
// drawn from the cellar among the ones at their peak; "Another one" draws
// again. Pure rules here; the database is in store.ts.
import { drinkStatus, type DrinkStatus } from "@/cellar/drink-status";

export const COLORS = ["rouge", "blanc", "rose", "effervescent"] as const;
export const PRICE_MAX = 100000;
export const SEEN_MAX = 500;

export type Filters = { color: string | null; maxPrice: number | null };

/** The filters as typed: an unknown colour means any colour, an empty or invalid price means no limit. */
export function parseFilters(color: unknown, maxPrice: unknown): Filters {
  const c = typeof color === "string" && (COLORS as readonly string[]).includes(color) ? color : null;
  const raw = typeof maxPrice === "number" ? maxPrice : typeof maxPrice === "string" && maxPrice.trim() !== "" ? Number(maxPrice.trim().replace(",", ".")) : NaN;
  const p = Number.isFinite(raw) && raw > 0 ? Math.min(raw, PRICE_MAX) : null;
  return { color: c, maxPrice: p };
}

export type TonightRow = {
  itemId: string;
  wineId: string;
  status: string;
  quantity: number;
  volumeMl: number;
  purchasePrice: string | number | null;
  color: string | null;
  drinkFrom: number | null;
  drinkTo: number | null;
};

export type Candidate<R extends TonightRow = TonightRow> = {
  row: R;
  /** The lines of this wine that fit the filters: where to look for the bottle. */
  itemIds: string[];
  quantity: number;
  /** For one bottle: what was paid, or the market estimate when no price was typed. Null when unknown. */
  price: number | null;
  estimated: boolean;
  drink: DrinkStatus;
};

/**
 * What one bottle of this line is worth: the price paid, else the estimate
 * (a quote per 75 cl, scaled to the bottle's size).
 */
export function bottlePrice(row: Pick<TonightRow, "purchasePrice" | "volumeMl">, estimate: number | null | undefined): { price: number; estimated: boolean } | null {
  if (row.purchasePrice != null && row.purchasePrice !== "") {
    const paid = Number(row.purchasePrice);
    if (Number.isFinite(paid) && paid >= 0) return { price: paid, estimated: false };
  }
  if (estimate != null && Number.isFinite(estimate) && estimate >= 0) {
    return { price: Math.round(estimate * (row.volumeMl / 750) * 100) / 100, estimated: true };
  }
  return null;
}

/**
 * One entry per wine that can be opened tonight: still in the cellar, inside
 * its drink window (so a wine without a window, too young or past is left
 * out), of the chosen colour, and not over the price. With a price limit, a
 * bottle whose price is unknown is left out: nothing says it fits.
 */
export function pool<R extends TonightRow>(rows: R[], estimates: Map<string, number | null>, filters: Filters, year: number): Candidate<R>[] {
  const byWine = new Map<string, Candidate<R>>();
  for (const row of rows) {
    if (row.status !== "in_cellar" || row.quantity <= 0) continue;
    if (filters.color && row.color !== filters.color) continue;
    const drink = drinkStatus(row.drinkFrom, row.drinkTo, year);
    if (!drink || (drink.key !== "ready" && drink.key !== "soon")) continue;
    const worth = bottlePrice(row, estimates.get(row.wineId));
    if (filters.maxPrice != null && (!worth || worth.price > filters.maxPrice)) continue;

    const seen = byWine.get(row.wineId);
    if (!seen) {
      byWine.set(row.wineId, { row, itemIds: [row.itemId], quantity: row.quantity, price: worth?.price ?? null, estimated: worth?.estimated ?? false, drink });
      continue;
    }
    seen.itemIds.push(row.itemId);
    seen.quantity += row.quantity;
    // Several lines of one wine: show the cheapest known price.
    if (worth && (seen.price == null || worth.price < seen.price)) {
      seen.row = row;
      seen.price = worth.price;
      seen.estimated = worth.estimated;
    }
  }
  return [...byWine.values()];
}

/**
 * Draws one wine, never one already shown while another is left. Once every
 * wine has been shown the round starts again (`restarted`), without handing
 * back the one on screen when there is a choice.
 */
export function draw<C extends { row: { wineId: string } }>(list: C[], seen: string[], rand: () => number = Math.random): { pick: C; restarted: boolean } | null {
  if (list.length === 0) return null;
  const shown = new Set(seen);
  let from = list.filter((c) => !shown.has(c.row.wineId));
  const restarted = from.length === 0 && shown.size > 0;
  if (from.length === 0) {
    const last = seen[seen.length - 1];
    from = list.length > 1 ? list.filter((c) => c.row.wineId !== last) : list;
  }
  const i = Math.min(from.length - 1, Math.max(0, Math.floor(rand() * from.length)));
  return { pick: from[i], restarted };
}
