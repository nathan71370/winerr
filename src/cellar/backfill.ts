// Fetches what a cellar still lacks — bottle photos and drink windows — one
// wine at a time, in the background. Started when the user saves AI settings
// and by the MCP tool `fetch_missing_photos`.
import { canSearchWeb } from "@/ai";
import { refreshDrinkWindow } from "@/catalog/drink-window";
import { refreshWineImage } from "@/images/fetch";
import { getUserAIConfig } from "@/settings/queries";
import { listCellar } from "./queries";

const running = new Set<string>();

export type BackfillStart =
  | { started: true; wines: number }
  | { started: false; reason: "noKeys" | "running" | "nothingMissing" };

export async function backfillCellar(userId: string): Promise<BackfillStart> {
  if (running.has(userId)) return { started: false, reason: "running" };
  const config = await getUserAIConfig(userId).catch(() => null);
  if (!canSearchWeb(config)) return { started: false, reason: "noKeys" };

  const rows = await listCellar(userId);
  const missing = [...new Set(rows.filter((r) => (!r.imageAt && !r.photoSearchedAt) || r.drinkFrom == null).map((r) => r.wineId))];
  if (missing.length === 0) return { started: false, reason: "nothingMissing" };

  running.add(userId);
  void (async () => {
    try {
      for (const wineId of missing) {
        await refreshWineImage(wineId, config);
        await refreshDrinkWindow(wineId, config);
      }
    } finally {
      running.delete(userId);
    }
  })();
  return { started: true, wines: missing.length };
}
