import { eq } from "drizzle-orm";
import { db } from "@/db";
import { expertRatings, wines } from "@/db/schema";
import type { AIConfig } from "@/ai/types";
import { lookupExpertRating } from "./lookup";
import type { ExpertRating, Scale } from "./rating";

export type StoredRating = ExpertRating & { origin: "web" | "manual"; fetchedAt: Date };

export async function getExpertRating(wineId: string): Promise<StoredRating | null> {
  const r = (await db.select().from(expertRatings).where(eq(expertRatings.wineId, wineId)).limit(1))[0];
  if (!r) return null;
  return {
    score: Number(r.score), scale: r.scale as Scale, critic: r.critic, sourceUrl: r.sourceUrl,
    origin: r.origin === "web" ? "web" : "manual", fetchedAt: r.fetchedAt,
  };
}

export async function setExpertRating(wineId: string, rating: ExpertRating, origin: "web" | "manual"): Promise<void> {
  const row = { score: String(rating.score), scale: rating.scale, critic: rating.critic, sourceUrl: rating.sourceUrl, origin, fetchedAt: new Date() };
  await db.insert(expertRatings).values({ wineId, ...row }).onConflictDoUpdate({ target: expertRatings.wineId, set: row });
}

export async function deleteExpertRating(wineId: string): Promise<void> {
  await db.delete(expertRatings).where(eq(expertRatings.wineId, wineId));
}

/** Looks the wine's rating up on the web and stores it. False when none was found (what is stored stays). */
export async function fetchExpertRating(wineId: string, config: AIConfig): Promise<boolean> {
  const wine = (await db.select().from(wines).where(eq(wines.id, wineId)).limit(1))[0];
  if (!wine) return false;
  const found = await lookupExpertRating({ producer: wine.producer, cuvee: wine.cuvee, vintage: wine.vintage, color: wine.color }, config);
  if (!found) return false;
  await setExpertRating(wineId, found, "web");
  return true;
}
