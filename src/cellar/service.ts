// Cellar writes, scoped to a user id the CALLER has already authenticated.
// Shared by the server actions (session) and the MCP server (token). Not a
// "use server" module: these functions trust the userId they are given.
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { cellarItems, wines, priceSnapshots, reviews, rebuyWines } from "@/db/schema";
import { ensureWine, type EnsureWineInput } from "@/catalog/service";
import { changedWineDetails } from "@/catalog/changes";
import { refreshDrinkWindow } from "@/catalog/drink-window";
import { refreshWinePrice, hasQuoteKeys } from "@/price/service";
import { refreshWineImage } from "@/images/fetch";
import { reconcileItemPlacements } from "@/cave/reconcile";
import { getUserAIConfig } from "@/settings/queries";
import { snapRating } from "@/reviews/rating";
import { todayLocalISO } from "@/lib/dates";

export type BottleInput = EnsureWineInput & {
  quantity: number;
  volumeMl?: number;
  purchasePrice?: number | null;
  purchaseDate?: string | null;
  /** Market quote per 75 cl; seeds the price history when the wine has none. */
  marketPriceEur?: number | null;
  drinkFrom?: number | null;
  drinkTo?: number | null;
};

const money = (n: number | null | undefined) => (n != null ? String(n) : null);

export async function addBottle(
  userId: string,
  d: BottleInput,
  /** `photo: false` when the caller stores a photo itself (the app's form). */
  { photo = true }: { photo?: boolean } = {},
): Promise<{ itemId: string; wineId: string }> {
  const wineId = await ensureWine(d);

  // A known drink window is set on the wine only when it has none yet — a
  // shared catalogue value is never clobbered.
  if (d.drinkFrom && d.drinkTo && d.drinkFrom > 0 && d.drinkTo >= d.drinkFrom) {
    await db.update(wines)
      .set({ drinkFrom: d.drinkFrom, drinkTo: d.drinkTo, drinkWindowSource: "web", drinkWindowFetchedAt: new Date() })
      .where(and(eq(wines.id, wineId), isNull(wines.drinkFrom)));
  }

  const [item] = await db.insert(cellarItems).values({
    userId,
    wineId,
    quantity: d.quantity,
    volumeMl: d.volumeMl ?? 750,
    purchasePrice: money(d.purchasePrice),
    purchaseDate: d.purchaseDate || todayLocalISO(),
  }).returning({ id: cellarItems.id });
  // Bought again: the wine leaves the "to buy again" list.
  if (d.quantity > 0) await db.delete(rebuyWines).where(and(eq(rebuyWines.userId, userId), eq(rebuyWines.wineId, wineId)));

  if (d.marketPriceEur != null) {
    try {
      const existing = await db.select({ id: priceSnapshots.id }).from(priceSnapshots)
        .where(eq(priceSnapshots.wineId, wineId)).limit(1);
      if (existing.length === 0) {
        await db.insert(priceSnapshots).values({ wineId, estimate: String(d.marketPriceEur), currency: "EUR", source: "web-enrich" });
      }
    } catch (e) {
      console.error("[price] seed failed", e);
    }
  }

  // Fire-and-forget (long-lived Node process, not serverless-safe): estimate
  // the drink window, refresh the quote and fetch a bottle photo when the user
  // has the keys. All
  // never throw, and both skip work already done (the seed above included).
  void (async () => {
    const aiConfig = await getUserAIConfig(userId).catch(() => null);
    void refreshDrinkWindow(wineId, aiConfig);
    if (hasQuoteKeys(aiConfig)) void refreshWinePrice(wineId, aiConfig);
    if (photo) void refreshWineImage(wineId, aiConfig);
  })();

  return { itemId: item.id, wineId };
}

export type BottlePatch = Partial<Omit<BottleInput, "marketPriceEur" | "drinkFrom" | "drinkTo">>;

/** Changes one bottle line. Wine fields re-resolve the catalogue wine; null when the line isn't the user's. */
export async function updateBottle(userId: string, itemId: string, patch: BottlePatch): Promise<{ wineId: string } | null> {
  const current = (await db
    .select({
      wineId: wines.id, producer: wines.producer, cuvee: wines.cuvee, vintage: wines.vintage,
      region: wines.region, country: wines.country, color: wines.color, grapes: wines.grapes, lwinCode: wines.lwinCode,
    })
    .from(cellarItems)
    .innerJoin(wines, eq(cellarItems.wineId, wines.id))
    .where(and(eq(cellarItems.id, itemId), eq(cellarItems.userId, userId)))
    .limit(1))[0];
  if (!current) return null;

  const pick = <K extends keyof typeof current>(k: K) => (k in patch ? (patch as Record<string, unknown>)[k] : current[k]) as (typeof current)[K];
  const wineId = await ensureWine({
    producer: pick("producer"),
    cuvee: pick("cuvee"),
    vintage: pick("vintage"),
    region: pick("region"),
    country: pick("country"),
    color: pick("color") ?? "rouge",
    grapes: pick("grapes"),
    lwinCode: pick("lwinCode"),
  });

  // ensureWine only fills blanks. Here someone who has the bottle corrects its
  // sheet on purpose, so what they changed replaces the value in place.
  const corrected = changedWineDetails(current, patch);
  if (Object.keys(corrected).length > 0) {
    // The drink window was estimated for the former colour: have it done again.
    const recolored = corrected.color !== undefined;
    await db.update(wines)
      .set({ ...corrected, ...(recolored ? { drinkWindowFetchedAt: null } : {}) })
      .where(eq(wines.id, wineId));
    if (recolored) void getUserAIConfig(userId).then((config) => refreshDrinkWindow(wineId, config)).catch(() => {});
  }

  await db.update(cellarItems).set({
    wineId,
    ...(patch.quantity != null ? { quantity: patch.quantity, status: patch.quantity > 0 ? "in_cellar" as const : "drunk" as const } : {}),
    ...(patch.volumeMl != null ? { volumeMl: patch.volumeMl } : {}),
    ...("purchasePrice" in patch ? { purchasePrice: money(patch.purchasePrice) } : {}),
    ...(patch.purchaseDate ? { purchaseDate: patch.purchaseDate } : {}),
  }).where(and(eq(cellarItems.id, itemId), eq(cellarItems.userId, userId)));

  // A line put back in the cellar by hand: its wine leaves the "to buy again" list.
  if (patch.quantity != null && patch.quantity > 0) {
    await db.delete(rebuyWines).where(and(eq(rebuyWines.userId, userId), eq(rebuyWines.wineId, wineId)));
  }

  await reconcileItemPlacements(userId, itemId);
  return { wineId };
}

/** Drinks `count` bottles of a line; at zero the line flips to "drunk". Returns what is left, or null. */
export async function drinkBottle(userId: string, itemId: string, count = 1): Promise<{ quantity: number } | null> {
  // Single atomic UPDATE — no window where quantity is 0 but the status lags.
  const [row] = await db.update(cellarItems).set({
    quantity: sql`greatest(${cellarItems.quantity} - ${count}, 0)`,
    status: sql`CASE WHEN ${cellarItems.quantity} - ${count} <= 0 THEN 'drunk'::cellar_status ELSE ${cellarItems.status} END`,
  }).where(and(eq(cellarItems.id, itemId), eq(cellarItems.userId, userId)))
    .returning({ quantity: cellarItems.quantity });
  if (!row) return null;
  await reconcileItemPlacements(userId, itemId);
  return row;
}

export async function removeBottle(userId: string, itemId: string): Promise<boolean> {
  const rows = await db.delete(cellarItems)
    .where(and(eq(cellarItems.id, itemId), eq(cellarItems.userId, userId)))
    .returning({ id: cellarItems.id });
  return rows.length > 0;
}

/** Score out of 5 (half points), with an optional tasting note and date. Fields left out keep their value. */
export async function rateWine(userId: string, wineId: string, r: { rating: number; tastingNote?: string | null; tastedAt?: string | null }): Promise<void> {
  const rating = String(snapRating(r.rating));
  const extra = {
    ...(r.tastingNote !== undefined ? { tastingNote: r.tastingNote || null } : {}),
    ...(r.tastedAt ? { tastedAt: r.tastedAt } : {}),
  };
  await db.insert(reviews)
    .values({ userId, wineId, rating, tastedAt: todayLocalISO(), ...extra })
    .onConflictDoUpdate({ target: [reviews.userId, reviews.wineId], set: { rating, ...extra } });
}
