import { eq } from "drizzle-orm";
import { db } from "@/db";
import { expertRatings, wines } from "@/db/schema";
import type { AIConfig } from "@/ai/types";
import { canSearchWeb } from "@/ai";
import { searchExpertRating, type FoundRating } from "./lookup";
import { otherVintage, type ExpertRating, type Scale } from "./rating";
import { needsExpertSearch, searchDate } from "./staleness";

export type StoredRating = ExpertRating & { origin: "web" | "manual"; fetchedAt: Date };

export async function getExpertRating(wineId: string): Promise<StoredRating | null> {
  const r = (await db.select().from(expertRatings).where(eq(expertRatings.wineId, wineId)).limit(1))[0];
  if (!r) return null;
  return {
    score: Number(r.score), scale: r.scale as Scale, critic: r.critic, sourceUrl: r.sourceUrl, vintage: r.vintage,
    origin: r.origin === "web" ? "web" : "manual", fetchedAt: r.fetchedAt,
  };
}

export async function setExpertRating(wineId: string, rating: ExpertRating, origin: "web" | "manual"): Promise<void> {
  const row = { score: String(rating.score), scale: rating.scale, critic: rating.critic, sourceUrl: rating.sourceUrl, vintage: rating.vintage, origin, fetchedAt: new Date() };
  await db.insert(expertRatings).values({ wineId, ...row }).onConflictDoUpdate({ target: expertRatings.wineId, set: row });
}

export async function deleteExpertRating(wineId: string): Promise<void> {
  await db.delete(expertRatings).where(eq(expertRatings.wineId, wineId));
}

/** Records when the score was last looked for; null lets the background search run again. */
export async function markExpertSearched(wineId: string, at: Date | null): Promise<void> {
  await db.update(wines).set({ expertSearchedAt: at }).where(eq(wines.id, wineId));
}

/**
 * Looks the wine's rating up on the web and stores it. False when none was
 * found (what is stored stays). With `auto`, only for a wine that has no
 * rating and was not searched lately.
 */
export async function fetchExpertRating(wineId: string, config: AIConfig, { auto = false } = {}): Promise<boolean> {
  const wine = (await db.select().from(wines).where(eq(wines.id, wineId)).limit(1))[0];
  if (!wine) return false;
  if (auto && (!needsExpertSearch(wine.expertSearchedAt, new Date()) || (await getExpertRating(wineId)))) return false;

  let found: FoundRating | null = null;
  let failed = false;
  try {
    found = await searchExpertRating({ producer: wine.producer, cuvee: wine.cuvee, vintage: wine.vintage, color: wine.color }, config);
  } catch (e) {
    console.error("[expert] search failed", e);
    failed = true;
  }
  // The sheet was corrected meanwhile: this answer is for the former wine.
  const now = (await db.select({ color: wines.color }).from(wines).where(eq(wines.id, wineId)).limit(1))[0];
  if (now?.color !== wine.color) return false;
  await markExpertSearched(wineId, searchDate(new Date(), failed));
  if (!found) return false;

  const stored = await getExpertRating(wineId);
  // Typed in while the background search ran: keep it.
  if (auto && stored) return false;
  // A score for this very vintage is not traded for another year's.
  if (stored && otherVintage(found.vintage, wine.vintage) && !otherVintage(stored.vintage, wine.vintage)) return false;
  await setExpertRating(wineId, found, "web");
  return true;
}

/** The background version: skips what is done, never throws. */
export async function refreshExpertRating(wineId: string, config: AIConfig | null): Promise<boolean> {
  try {
    return canSearchWeb(config) ? await fetchExpertRating(wineId, config, { auto: true }) : false;
  } catch (e) {
    console.error("[expert] refresh failed", e);
    return false;
  }
}
