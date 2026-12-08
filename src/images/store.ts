import { eq } from "drizzle-orm";
import { db } from "@/db";
import { wineImages, wines } from "@/db/schema";

/** Marks the photo question as settled, so the background search skips this wine. */
export async function markPhotoSearched(wineId: string): Promise<void> {
  await db.update(wines).set({ photoSearchedAt: new Date() }).where(eq(wines.id, wineId));
}

export async function setWineImage(wineId: string, base64: string, mime: string): Promise<void> {
  // createdAt moves with each new picture: it is the version in the image URL.
  await db
    .insert(wineImages)
    .values({ wineId, data: base64, mime })
    .onConflictDoUpdate({ target: wineImages.wineId, set: { data: base64, mime, createdAt: new Date() } });
  await markPhotoSearched(wineId);
}

export async function deleteWineImage(wineId: string): Promise<void> {
  await db.delete(wineImages).where(eq(wineImages.wineId, wineId));
  await markPhotoSearched(wineId);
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
