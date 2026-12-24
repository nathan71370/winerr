"use server";

import { revalidatePath } from "next/cache";
import { requireUserId } from "@/auth/require-user";
import { markRebuy, unmarkRebuy } from "./store";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function refresh(wineId: string) {
  revalidatePath(`/wine/${wineId}`);
  revalidatePath("/rebuy");
  revalidatePath("/cellar");
}

export async function markRebuyAction(formData: FormData): Promise<void> {
  const userId = await requireUserId();
  const wineId = String(formData.get("wineId") ?? "");
  if (!UUID.test(wineId)) return;
  await markRebuy(userId, wineId);
  refresh(wineId);
}

export async function unmarkRebuyAction(formData: FormData): Promise<void> {
  const userId = await requireUserId();
  const wineId = String(formData.get("wineId") ?? "");
  if (!UUID.test(wineId)) return;
  await unmarkRebuy(userId, wineId);
  refresh(wineId);
}
