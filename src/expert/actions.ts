"use server";

import { revalidatePath } from "next/cache";
import { ownerOf } from "@/cellar/owner";
import { canSearchWeb } from "@/ai";
import { getUserAIConfig } from "@/settings/queries";
import { parseManualRating } from "./rating";
import { deleteExpertRating, fetchExpertRating, markExpertSearched, setExpertRating } from "./store";

type Result = { ok: true } | { error: string };

function done(wineId: string): Result {
  revalidatePath(`/wine/${wineId}`);
  return { ok: true };
}

/** Looks on the web for a published rating, with the account's own keys. */
export async function searchExpertRatingAction(wineId: string): Promise<Result> {
  const userId = await ownerOf(wineId);
  if (!userId) return { error: "notYours" };
  const config = await getUserAIConfig(userId);
  if (!canSearchWeb(config)) return { error: "needKeys" };
  if (!(await fetchExpertRating(wineId, config))) return { error: "noExpertFound" };
  return done(wineId);
}

/** Keeps a rating typed in by hand: score, scale, who gave it, and optionally the page. */
export async function saveExpertRatingAction(wineId: string, input: { score: string; scale: string; critic: string; url: string; vintage: string }): Promise<Result> {
  if (!(await ownerOf(wineId))) return { error: "notYours" };
  const rating = parseManualRating(input ?? {});
  if (!rating) return { error: "invalidExpert" };
  await setExpertRating(wineId, rating, "manual");
  return done(wineId);
}

export async function removeExpertRatingAction(wineId: string): Promise<Result> {
  if (!(await ownerOf(wineId))) return { error: "notYours" };
  await deleteExpertRating(wineId);
  // Removed on purpose: the background search must not bring it straight back.
  await markExpertSearched(wineId, new Date());
  return done(wineId);
}
