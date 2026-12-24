"use server";

import { auth } from "@/auth/session";
import { listCellar } from "@/cellar/queries";
import { latestSnapshots } from "@/price/queries";
import { draw, parseFilters, pool, SEEN_MAX } from "./tonight";
import { spotsOf, type Spot } from "./store";

export type DrawnBottle = {
  wineId: string;
  producer: string;
  cuvee: string | null;
  vintage: number | null;
  region: string | null;
  color: string | null;
  imageAt: number | null;
  volumeMl: number;
  quantity: number;
  price: number | null;
  estimated: boolean;
  drink: { key: "young" | "ready" | "soon" | "past"; from: number; to: number };
  rating: number | null;
  spots: Spot[];
};
export type DrawResult =
  | { bottle: DrawnBottle; choices: number; restarted: boolean; color: string | null; maxPrice: number | null }
  | { error: string };

/**
 * Draws one bottle of the member's own cellar among the ones at their peak,
 * of the colour and under the price given. `seen` holds the wines already
 * shown in this round, so "Another one" brings a different one. Reads the
 * cellar, changes nothing.
 */
export async function drawTonightAction(color: unknown, maxPrice: unknown, seen: unknown): Promise<DrawResult> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { error: "unauth" };

  const filters = parseFilters(color, maxPrice);
  const shown = Array.isArray(seen) ? seen.filter((s): s is string => typeof s === "string" && s.length <= 64).slice(-SEEN_MAX) : [];

  const rows = (await listCellar(userId)).filter((r) => r.status === "in_cellar" && r.quantity > 0);
  if (rows.length === 0) return { error: "emptyCellar" };

  const snapshots = await latestSnapshots([...new Set(rows.map((r) => r.wineId))]);
  const estimates = new Map([...snapshots].map(([id, s]) => [id, s.estimate]));
  const list = pool(rows, estimates, filters, new Date().getFullYear());
  const drawn = draw(list, shown);
  if (!drawn) return { error: "tonightNone" };

  const { row } = drawn.pick;
  return {
    bottle: {
      wineId: row.wineId,
      producer: row.producer,
      cuvee: row.cuvee,
      vintage: row.vintage,
      region: row.region,
      color: row.color,
      imageAt: row.imageAt ? row.imageAt.getTime() : null,
      volumeMl: row.volumeMl,
      quantity: drawn.pick.quantity,
      price: drawn.pick.price,
      estimated: drawn.pick.estimated,
      drink: drawn.pick.drink,
      rating: row.rating != null ? Number(row.rating) : null,
      spots: await spotsOf(userId, drawn.pick.itemIds),
    },
    choices: list.length,
    restarted: drawn.restarted,
    color: filters.color,
    maxPrice: filters.maxPrice,
  };
}
