"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { cellarItems } from "@/db/schema";
import { requireUserId } from "@/auth/require-user";
import { canSearchWeb } from "@/ai";
import { getUserAIConfig } from "@/settings/queries";
import { deleteWineImage, setWineImage } from "./store";
import { refreshWineImage } from "./fetch";

type Result = { ok: true } | { error: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A wine's photo belongs to the shared catalogue: only someone who has (or
// had) a bottle of it in their cellar may change it.
async function ownerOf(wineId: string): Promise<string | null> {
  const userId = await requireUserId();
  if (!UUID.test(wineId)) return null;
  const mine = await db.select({ id: cellarItems.id }).from(cellarItems)
    .where(and(eq(cellarItems.userId, userId), eq(cellarItems.wineId, wineId))).limit(1);
  return mine.length > 0 ? userId : null;
}

function done(wineId: string): Result {
  revalidatePath(`/wine/${wineId}`);
  revalidatePath("/cellar");
  return { ok: true };
}

/** Replaces the photo with one the user picked (a JPEG, downscaled in the browser). */
export async function replaceWinePhotoAction(wineId: string, jpegBase64: string): Promise<Result> {
  if (!(await ownerOf(wineId))) return { error: "notYours" };
  if (typeof jpegBase64 !== "string" || jpegBase64.length < 200 || jpegBase64.length > 4_000_000) return { error: "badImage" };
  const head = Buffer.from(jpegBase64.slice(0, 8), "base64");
  if (head[0] !== 0xff || head[1] !== 0xd8) return { error: "badImage" };
  await setWineImage(wineId, jpegBase64, "image/jpeg");
  return done(wineId);
}

/** Removes the photo; the drawn bottle shows instead and no search brings one back. */
export async function removeWinePhotoAction(wineId: string): Promise<Result> {
  if (!(await ownerOf(wineId))) return { error: "notYours" };
  await deleteWineImage(wineId);
  return done(wineId);
}

/** Looks for a photo on the web, on request, even after an earlier search found none. */
export async function searchWinePhotoAction(wineId: string): Promise<Result> {
  const userId = await ownerOf(wineId);
  if (!userId) return { error: "notYours" };
  const config = await getUserAIConfig(userId);
  if (!canSearchWeb(config)) return { error: "needKeys" };
  if (!(await refreshWineImage(wineId, config, { force: true }))) return { error: "noPhotoFound" };
  return done(wineId);
}
