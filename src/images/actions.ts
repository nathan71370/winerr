"use server";

import { revalidatePath } from "next/cache";
import { ownerOf } from "@/cellar/owner";
import { canSearchWeb } from "@/ai";
import { getUserAIConfig } from "@/settings/queries";
import { deleteWineImage, setWineImage } from "./store";
import { refreshWineImage } from "./fetch";

type Result = { ok: true } | { error: string };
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
  await setWineImage(wineId, jpegBase64, "image/jpeg", "user");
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
