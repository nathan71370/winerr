import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { wineImages, wines } from "@/db/schema";

export type PhotoOrigin = "web" | "user";

/** Marks the photo question as settled, so the background search skips this wine. */
export async function markPhotoSearched(wineId: string): Promise<void> {
  await db.update(wines).set({ photoSearchedAt: new Date() }).where(eq(wines.id, wineId));
}

export async function setWineImage(wineId: string, base64: string, mime: string, origin: PhotoOrigin): Promise<void> {
  // createdAt moves with each new picture: it is the version in the image URL.
  await db
    .insert(wineImages)
    .values({ wineId, data: base64, mime, origin })
    .onConflictDoUpdate({ target: wineImages.wineId, set: { data: base64, mime, origin, createdAt: new Date() } });
  await markPhotoSearched(wineId);
}

export async function deleteWineImage(wineId: string): Promise<void> {
  await db.delete(wineImages).where(eq(wineImages.wineId, wineId));
  await markPhotoSearched(wineId);
}

/**
 * The wine's sheet was corrected, so a photo found for the former sheet no
 * longer counts: it goes, and a new search is allowed. Returns what is left:
 * "user" (their own picture, still right), "unknown" (from before the origin
 * was recorded, to replace only by a better one) or "none".
 */
export async function dropOutdatedPhoto(wineId: string): Promise<"user" | "unknown" | "none"> {
  await db.delete(wineImages).where(and(eq(wineImages.wineId, wineId), eq(wineImages.origin, "web")));
  const left = (await db.select({ origin: wineImages.origin }).from(wineImages).where(eq(wineImages.wineId, wineId)).limit(1))[0];
  if (left) return left.origin === "user" ? "user" : "unknown";
  await db.update(wines).set({ photoSearchedAt: null }).where(eq(wines.id, wineId));
  return "none";
}

/** Someone's own picture follows their bottle to the sheet it now points to, when that one has none. */
export async function carryOwnPhoto(fromWineId: string, toWineId: string): Promise<void> {
  const own = (await db.select().from(wineImages)
    .where(and(eq(wineImages.wineId, fromWineId), eq(wineImages.origin, "user"))).limit(1))[0];
  if (own && !(await wineImageDate(toWineId))) await setWineImage(toWineId, own.data, own.mime, "user");
}

export async function getWineImage(wineId: string): Promise<{ data: string; mime: string } | null> {
  const r = (await db
    .select({ data: wineImages.data, mime: wineImages.mime })
    .from(wineImages)
    .where(eq(wineImages.wineId, wineId))
    .limit(1))[0];
  return r ?? null;
}

/** When the wine's picture was stored, or null when it has none. */
export async function wineImageDate(wineId: string): Promise<Date | null> {
  const r = (await db.select({ at: wineImages.createdAt }).from(wineImages).where(eq(wineImages.wineId, wineId)).limit(1))[0];
  return r?.at ?? null;
}
