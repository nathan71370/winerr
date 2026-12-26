"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUserId } from "@/auth/require-user";
import { addBottleSchema, updateBottleSchema } from "@/lib/validation";
import { addBottle, updateBottle, drinkBottle, removeBottle } from "@/cellar/service";

export async function addBottleAction(_prev: unknown, formData: FormData) {
  const userId = await requireUserId();
  const parsed = addBottleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: "invalidBottle" };
  }
  const d = parsed.data;
  const year = (k: string) => {
    const n = Number(formData.get(k));
    return Number.isInteger(n) && n > 0 ? n : null;
  };
  const { wineId } = await addBottle(userId, { ...d, drinkFrom: year("drinkFrom"), drinkTo: year("drinkTo") }, { photo: false });
  const imageB64 = formData.get("imageB64");
  const imageMime = formData.get("imageMime");
  const imageUrl = formData.get("imageUrl");
  const { setWineImage } = await import("@/images/store");
  const { downloadImage, refreshWineImage } = await import("@/images/fetch");
  // Prefer the web product image the form found, then the user's own photo,
  // then a search of our own in the background.
  const web = typeof imageUrl === "string" && imageUrl.length > 0 ? await downloadImage(imageUrl) : null;
  if (web) {
    await setWineImage(wineId, web.base64, web.mime, "web");
  } else if (
    typeof imageB64 === "string" && imageB64.length > 0 && imageB64.length < 4_000_000 &&
    typeof imageMime === "string" && imageMime.startsWith("image/")
  ) {
    await setWineImage(wineId, imageB64, imageMime, "user");
  } else {
    const { getUserAIConfig } = await import("@/settings/queries");
    void getUserAIConfig(userId).then((config) => refreshWineImage(wineId, config)).catch(() => {});
  }
  revalidatePath("/cellar");
  revalidatePath("/cave");
  redirect("/cellar");
}

export async function updateBottleAction(_prev: unknown, formData: FormData) {
  const userId = await requireUserId();
  const parsed = updateBottleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: "invalidBottle" };
  }
  const d = parsed.data;

  const { itemId, marketPriceEur: _ignored, ...patch } = d;
  void _ignored;
  const updated = await updateBottle(userId, itemId, patch);
  if (!updated) return { error: "bottleNotFound" };
  const { wineId } = updated;

  revalidatePath("/cellar");
  revalidatePath("/cave");
  revalidatePath(`/wine/${wineId}`);
  redirect(`/wine/${wineId}`);
}

export async function deleteBottleAction(formData: FormData) {
  const userId = await requireUserId();
  await removeBottle(userId, String(formData.get("itemId")));
  revalidatePath("/wine/[id]", "page");
  revalidatePath("/cellar");
  revalidatePath("/cave");
}

export async function markDrunkAction(formData: FormData) {
  const userId = await requireUserId();
  await drinkBottle(userId, String(formData.get("itemId")));
  revalidatePath("/wine/[id]", "page");
  revalidatePath("/cellar");
  revalidatePath("/cave");
}
