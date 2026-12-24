// The "to buy again" marks, scoped to a user id the CALLER has already
// authenticated (same rule as src/cellar/service.ts).
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { cellarItems, rebuyWines, reviews, wineImages, wines } from "@/db/schema";
import { canMarkRebuy, lastPaid, type LastPaid } from "./rebuy";

const linesOf = (userId: string, wineId: string) =>
  db.select({ status: cellarItems.status, quantity: cellarItems.quantity })
    .from(cellarItems)
    .where(and(eq(cellarItems.userId, userId), eq(cellarItems.wineId, wineId)));

/** Marks the wine; false when the member never had it or still has a bottle of it. */
export async function markRebuy(userId: string, wineId: string): Promise<boolean> {
  if (!canMarkRebuy(await linesOf(userId, wineId))) return false;
  await db.insert(rebuyWines).values({ userId, wineId }).onConflictDoNothing();
  return true;
}

export async function unmarkRebuy(userId: string, wineId: string): Promise<void> {
  await db.delete(rebuyWines).where(and(eq(rebuyWines.userId, userId), eq(rebuyWines.wineId, wineId)));
}

export async function isMarkedRebuy(userId: string, wineId: string): Promise<boolean> {
  const rows = await db.select({ wineId: rebuyWines.wineId }).from(rebuyWines)
    .where(and(eq(rebuyWines.userId, userId), eq(rebuyWines.wineId, wineId))).limit(1);
  return rows.length > 0;
}

export async function countRebuy(userId: string): Promise<number> {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(rebuyWines).where(eq(rebuyWines.userId, userId));
  return row?.n ?? 0;
}

export type RebuyRow = {
  wineId: string;
  producer: string;
  cuvee: string | null;
  vintage: number | null;
  region: string | null;
  color: string | null;
  rating: string | null;
  imageAt: Date | null;
  paid: LastPaid | null;
};

/** The marked wines, by name, each with the last price the member paid and their score. */
export async function listRebuy(userId: string): Promise<RebuyRow[]> {
  const marked = await db
    .select({
      wineId: wines.id,
      producer: wines.producer,
      cuvee: wines.cuvee,
      vintage: wines.vintage,
      region: wines.region,
      color: wines.color,
      rating: reviews.rating,
      imageAt: wineImages.createdAt,
    })
    .from(rebuyWines)
    .innerJoin(wines, eq(rebuyWines.wineId, wines.id))
    .leftJoin(reviews, and(eq(reviews.wineId, wines.id), eq(reviews.userId, rebuyWines.userId)))
    .leftJoin(wineImages, eq(wineImages.wineId, wines.id))
    .where(eq(rebuyWines.userId, userId))
    .orderBy(asc(wines.producer), asc(wines.cuvee), asc(wines.vintage));
  if (marked.length === 0) return [];

  const lines = await db
    .select({
      wineId: cellarItems.wineId,
      status: cellarItems.status,
      quantity: cellarItems.quantity,
      volumeMl: cellarItems.volumeMl,
      purchasePrice: cellarItems.purchasePrice,
      purchaseDate: cellarItems.purchaseDate,
      createdAt: cellarItems.createdAt,
    })
    .from(cellarItems)
    .where(and(eq(cellarItems.userId, userId), inArray(cellarItems.wineId, marked.map((m) => m.wineId))));

  return marked.map((m) => ({ ...m, paid: lastPaid(lines.filter((l) => l.wineId === m.wineId)) }));
}
