"use server";

import { auth } from "@/auth/session";
import { getAIProvider } from "@/ai";
import { listCellar } from "@/cellar/queries";
import { getUserAIConfig } from "@/settings/queries";
import { getLang } from "@/i18n/server";
import { candidates, cleanDish, pairingData, pairingInstructions, parsePicks } from "./pairing";

export type PairedBottle = {
  wineId: string;
  producer: string;
  cuvee: string | null;
  vintage: number | null;
  region: string | null;
  color: string | null;
  imageAt: number | null;
  quantity: number;
  drink: { key: "young" | "ready" | "soon" | "past"; from: number; to: number } | null;
  why: string;
};
export type PairingResult = { dish: string; bottles: PairedBottle[] } | { error: string };

/**
 * Up to three bottles of the member's own cellar for the dish they typed,
 * asked to the AI of their own account. Reads the cellar, changes nothing.
 */
export async function pairDishAction(input: string): Promise<PairingResult> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { error: "unauth" };

  const dish = cleanDish(input);
  if (!dish) return { error: "invalidDish" };

  const provider = getAIProvider(await getUserAIConfig(userId));
  if (!provider) return { error: "needKeys" };

  const list = candidates(await listCellar(userId), new Date().getFullYear());
  if (list.length === 0) return { error: "emptyCellar" };

  try {
    const answer = await provider.askJson(pairingInstructions(await getLang()), pairingData(dish, list));
    const picks = parsePicks(answer, list);
    if (picks.length === 0) return { error: "noPairing" };
    return {
      dish,
      bottles: picks.map((p) => ({
        wineId: p.row.wineId,
        producer: p.row.producer,
        cuvee: p.row.cuvee,
        vintage: p.row.vintage,
        region: p.row.region,
        color: p.row.color,
        imageAt: p.row.imageAt ? p.row.imageAt.getTime() : null,
        quantity: p.quantity,
        drink: p.drink,
        why: p.why,
      })),
    };
  } catch (e) {
    // Never the request itself: it carries nothing secret, but the SDK error may quote headers.
    console.error("[pairing] failed", e instanceof Error ? e.message : "error");
    const msg = e instanceof Error ? e.message : "";
    return { error: msg.includes("429") ? "pairingQuota" : "pairingFailed" };
  }
}
