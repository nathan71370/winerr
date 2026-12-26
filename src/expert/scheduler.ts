// Looks for the critics' scores the cellars still lack, a few wines at a time,
// with each user's own keys. Same shape as src/price/scheduler.ts: started
// once at boot, in a long-lived process. A wine is searched once, then again
// only after six months (src/expert/staleness.ts).
const SWEEP_MS = 6 * 60 * 60 * 1000;
const FIRST_SWEEP_MS = 90 * 1000;
const MAX_PER_SWEEP = 25; // per user
const PAUSE_MS = 3000;
// Trial: stop once this many wines were searched, to see how many get a score.
const TRIAL_WINES = 10;

let started = false;

async function sweep(): Promise<void> {
  try {
    const { and, count, eq, isNotNull, isNull } = await import("drizzle-orm");
    const { db } = await import("@/db");
    const { cellarItems, expertRatings, userSettings, wines } = await import("@/db/schema");
    const { canSearchWeb } = await import("@/ai");
    const { getUserAIConfig } = await import("@/settings/queries");
    const { refreshExpertRating } = await import("./store");
    const { needsExpertSearch } = await import("./staleness");

    const searched = async () => (await db.select({ n: count() }).from(wines).where(isNotNull(wines.expertSearchedAt)))[0].n;

    // Every wine in a cellar without a score, grouped by user, largest first.
    const rows = await db
      .selectDistinct({ userId: cellarItems.userId, wineId: wines.id, searchedAt: wines.expertSearchedAt })
      .from(cellarItems)
      .innerJoin(userSettings, eq(userSettings.userId, cellarItems.userId))
      .innerJoin(wines, eq(wines.id, cellarItems.wineId))
      .leftJoin(expertRatings, eq(expertRatings.wineId, wines.id))
      .where(and(eq(cellarItems.status, "in_cellar"), isNull(expertRatings.wineId)));
    const byUser = new Map<string, string[]>();
    for (const r of rows) {
      if (!needsExpertSearch(r.searchedAt, new Date())) continue;
      byUser.set(r.userId, [...(byUser.get(r.userId) ?? []), r.wineId]);
    }

    for (const [userId, wineIds] of [...byUser].sort((a, b) => b[1].length - a[1].length)) {
      const config = await getUserAIConfig(userId).catch(() => null);
      if (!canSearchWeb(config)) continue;
      for (const wineId of wineIds.slice(0, MAX_PER_SWEEP)) {
        if ((await searched()) >= TRIAL_WINES) return;
        await refreshExpertRating(wineId, config);
        await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
      }
    }
  } catch (e) {
    console.error("[expert] sweep failed", e);
  }
}

export function startExpertScheduler(): void {
  if (started) return;
  started = true;
  setTimeout(() => void sweep(), FIRST_SWEEP_MS);
  setInterval(() => void sweep(), SWEEP_MS);
}
