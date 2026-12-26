// What the app looked up for a wine (drink window, quote, photo, critic's
// score), looked up again after its sheet was corrected.
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { wines } from "@/db/schema";
import { refreshDrinkWindow } from "@/catalog/drink-window";
import { deleteExpertRating, getExpertRating, markExpertSearched, refreshExpertRating } from "@/expert/store";
import { refreshWineImage } from "@/images/fetch";
import { dropOutdatedPhoto } from "@/images/store";
import { hasQuoteKeys, refreshWinePrice } from "@/price/service";
import { getUserAIConfig } from "@/settings/queries";
import type { RefreshScope } from "./changes";

/**
 * Clears at once what is now wrong, then looks everything up again in the
 * background with the user's keys (long-lived Node process, like addBottle).
 * What someone entered by hand, a photo or a score, stays.
 */
export async function refreshCorrectedWine(wineId: string, userId: string, scope: RefreshScope): Promise<void> {
  if (scope === "none") return;
  await db.update(wines).set({ drinkWindowFetchedAt: null }).where(eq(wines.id, wineId));

  const everything = scope === "all";
  const photo = everything ? await dropOutdatedPhoto(wineId) : "user";
  if (everything) {
    if ((await getExpertRating(wineId))?.origin === "web") await deleteExpertRating(wineId);
    await markExpertSearched(wineId, null);
  }

  void (async () => {
    const config = await getUserAIConfig(userId);
    void refreshDrinkWindow(wineId, config);
    if (!everything || !hasQuoteKeys(config)) return;
    void refreshWinePrice(wineId, config, { force: true });
    if (photo !== "user") void refreshWineImage(wineId, config, { replace: photo === "unknown" });
    void refreshExpertRating(wineId, config);
  })().catch((e) => console.error("[refresh] after a correction failed", e));
}
