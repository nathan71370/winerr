// "To buy again": a wine whose last bottle is gone can be marked, and a list
// gathers the marked wines with the last price paid and the member's score,
// to open at the wine shop. Pure rules here; the database is in store.ts.

export type BottleLine = {
  status: string;
  quantity: number;
  volumeMl: number;
  purchasePrice: string | number | null;
  purchaseDate: string | null;
  createdAt: Date | string;
};

/** Bottles of this wine still in the cellar. */
export function leftInCellar(lines: Pick<BottleLine, "status" | "quantity">[]): number {
  return lines.reduce((n, l) => n + (l.status === "in_cellar" && l.quantity > 0 ? l.quantity : 0), 0);
}

/** A wine can be marked once the member has had it and no bottle of it is left. */
export function canMarkRebuy(lines: Pick<BottleLine, "status" | "quantity">[]): boolean {
  return lines.length > 0 && leftInCellar(lines) === 0;
}

export type LastPaid = { price: number; volumeMl: number; date: string | null };

const time = (d: Date | string) => new Date(d).getTime() || 0;

/**
 * The price of the most recent purchase that has one: by purchase date, and by
 * the date the line was added when two purchases share a day or have no date.
 */
export function lastPaid(lines: BottleLine[]): LastPaid | null {
  let best: BottleLine | null = null;
  for (const l of lines) {
    if (l.purchasePrice == null || l.purchasePrice === "") continue;
    const price = Number(l.purchasePrice);
    if (!Number.isFinite(price) || price < 0) continue;
    if (!best) { best = l; continue; }
    const a = l.purchaseDate ?? "", b = best.purchaseDate ?? "";
    if (a > b || (a === b && time(l.createdAt) > time(best.createdAt))) best = l;
  }
  return best ? { price: Number(best.purchasePrice), volumeMl: best.volumeMl, date: best.purchaseDate } : null;
}
