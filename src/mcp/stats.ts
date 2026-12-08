// Pure cellar summary for the MCP `get_stats` tool.
import { drinkStatus } from "@/cellar/drink-status";

export type StatRow = {
  quantity: number;
  volumeMl: number;
  color: string | null;
  region: string | null;
  vintage: number | null;
  purchasePrice: number | null;
  estimate: number | null;
  drinkFrom: number | null;
  drinkTo: number | null;
  hasPhoto?: boolean;
};

const tally = (rows: StatRow[], key: (r: StatRow) => string | number | null) => {
  const out: Record<string, number> = {};
  for (const r of rows) {
    const k = key(r);
    out[k == null ? "unknown" : String(k)] = (out[k == null ? "unknown" : String(k)] ?? 0) + r.quantity;
  }
  return out;
};

export function cellarStats(rows: StatRow[], year: number) {
  let purchase = 0;
  let estimated = 0;
  let litres = 0;
  for (const r of rows) {
    if (r.purchasePrice != null) purchase += r.purchasePrice * r.quantity;
    if (r.estimate != null) estimated += r.estimate * r.quantity * (r.volumeMl / 750);
    litres += (r.quantity * r.volumeMl) / 1000;
  }
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    bottles: rows.reduce((s, r) => s + r.quantity, 0),
    references: rows.length,
    litres: round(litres),
    purchaseValueEur: round(purchase),
    estimatedValueEur: round(estimated),
    withoutPhoto: rows.filter((r) => r.hasPhoto === false).length,
    withoutDrinkWindow: rows.filter((r) => r.drinkFrom == null).length,
    byColor: tally(rows, (r) => r.color),
    byRegion: tally(rows, (r) => r.region),
    byVintage: tally(rows, (r) => r.vintage),
    byDrinkWindow: tally(rows, (r) => drinkStatus(r.drinkFrom, r.drinkTo, year)?.key ?? null),
  };
}
