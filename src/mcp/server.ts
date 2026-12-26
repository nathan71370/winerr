// MCP server: an assistant (Claude or another) reads and keeps one user's
// cellar. Every tool is scoped to the user the token belongs to and goes
// through the same service functions as the app's own forms.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { listCellar, getWineWithBottles } from "@/cellar/queries";
import { addBottle, updateBottle, drinkBottle, removeBottle, rateWine } from "@/cellar/service";
import { drinkStatus } from "@/cellar/drink-status";
import { latestSnapshots } from "@/price/queries";
import { getExpertRating } from "@/expert/store";
import { normalize } from "@/lib/normalize";
import { cellarStats } from "@/mcp/stats";
import { backfillCellar } from "@/cellar/backfill";
import { getSettingsState } from "@/settings/queries";

type Result = { content: { type: "text"; text: string }[]; isError?: boolean };
const text = (value: unknown, isError = false): Result => ({
  content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }],
  ...(isError ? { isError } : {}),
});
const NOT_FOUND = "No bottle line with this itemId in the cellar.";

const color = z.enum(["rouge", "blanc", "rose", "effervescent"]).describe("rouge (red), blanc (white), rose (rosé) or effervescent (sparkling)");
const itemId = z.string().uuid().describe("Bottle line id, from get_cellar");
const wineId = z.string().uuid().describe("Wine id, from get_cellar");
const vintage = z.number().int().min(1800).max(2100).describe("Year; leave out (or null) for a non-vintage wine");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("YYYY-MM-DD");
const wineFields = {
  producer: z.string().min(1).describe("Estate / producer, e.g. \"Château Batailley\""),
  cuvee: z.string().describe("Cuvée or appellation wine name, e.g. \"Lions de Batailley\""),
  vintage,
  color,
  region: z.string().describe("Region or appellation, e.g. \"Pauillac\""),
  country: z.string(),
  grapes: z.string().describe("Grape varieties, comma separated"),
};
const bottleFields = {
  quantity: z.number().int().min(1).max(9999),
  volumeMl: z.number().int().min(100).max(30000).describe("Bottle size in millilitres: 750 standard, 1500 magnum. Default 750"),
  purchasePrice: z.number().min(0).describe("Price paid per bottle, in euros"),
  purchaseDate: isoDate,
};
const opt = <T extends Record<string, z.ZodTypeAny>>(shape: T, nullable = false) =>
  Object.fromEntries(Object.entries(shape).map(([k, v]) => [k, nullable ? v.nullable().optional() : v.optional()])) as { [K in keyof T]: z.ZodOptional<T[K]> };

async function cellarOf(userId: string) {
  const rows = await listCellar(userId);
  const quotes = await latestSnapshots([...new Set(rows.map((r) => r.wineId))]);
  const year = new Date().getFullYear();
  return rows.map((r) => ({
    itemId: r.itemId,
    wineId: r.wineId,
    producer: r.producer,
    cuvee: r.cuvee,
    vintage: r.vintage,
    color: r.color,
    region: r.region,
    country: r.country,
    grapes: r.grapes,
    quantity: r.quantity,
    volumeMl: r.volumeMl,
    status: r.status,
    purchasePrice: r.purchasePrice != null ? Number(r.purchasePrice) : null,
    purchaseDate: r.purchaseDate,
    marketPricePer75cl: quotes.get(r.wineId)?.estimate ?? null,
    drinkFrom: r.drinkFrom,
    drinkTo: r.drinkTo,
    drinkWindow: drinkStatus(r.drinkFrom, r.drinkTo, year)?.key ?? null,
    hasPhoto: r.imageAt != null,
    rating: r.rating != null ? Number(r.rating) : null,
  }));
}

export function createMcpServer(userId: string, onWrite: () => void = () => {}): McpServer {
  const server = new McpServer({ name: "winerr", version: "1.0.0" });

  server.registerTool("get_cellar", {
    title: "Read the cellar",
    description: "Lists the bottle lines of the cellar: wine (producer, cuvée, vintage, colour, region), quantity, bottle size, price paid, market quote per 75 cl, drink window (young, ready, soon, past) and the user's score out of 5. Sorted by producer. `total` counts the matches before paging.",
    inputSchema: {
      text: z.string().optional().describe("Part of the producer, cuvée, region or grapes; accents and case ignored"),
      color: color.optional(),
      status: z.enum(["in_cellar", "drunk"]).optional().describe("Default in_cellar"),
      drinkWindow: z.enum(["young", "ready", "soon", "past"]).optional().describe("young: too early; ready: at its peak; soon: last year or so; past: peak gone"),
      limit: z.number().int().min(1).max(200).optional().describe("Default 100"),
      offset: z.number().int().min(0).optional(),
    },
    annotations: { readOnlyHint: true },
  }, async (a) => {
    const needle = normalize(a.text);
    const hits = (await cellarOf(userId))
      .filter((b) => b.status === (a.status ?? "in_cellar")
        && (!a.color || b.color === a.color)
        && (!a.drinkWindow || b.drinkWindow === a.drinkWindow)
        && (!needle || normalize(`${b.producer} ${b.cuvee ?? ""} ${b.region ?? ""} ${b.grapes ?? ""}`).includes(needle)))
      .sort((x, y) => x.producer.localeCompare(y.producer) || (x.vintage ?? 0) - (y.vintage ?? 0));
    const from = a.offset ?? 0;
    return text({ total: hits.length, bottles: hits.slice(from, from + (a.limit ?? 100)) });
  });

  server.registerTool("get_wine", {
    title: "Read one wine",
    description: "Everything about one wine: its catalogue sheet, the user's bottle lines of it, and their review (score, tasting note, date), and the rating a critic or a guide published for it when one is known (expertRating: score, scale, critic, source, and the vintage it was given to, which may not be this one).",
    inputSchema: { wineId },
    annotations: { readOnlyHint: true },
  }, async (a) => {
    const found = await getWineWithBottles(userId, a.wineId);
    if (!found) return text("No wine with this id.", true);
    const { refLabelImage: _image, ...wine } = found.wine;
    void _image;
    return text({ wine, bottles: found.bottles, review: found.review, expertRating: await getExpertRating(a.wineId) });
  });

  server.registerTool("add_bottle", {
    title: "Add bottles",
    description: "Adds a bottle line to the cellar. The wine is matched to the catalogue on producer + cuvée + vintage and created when new. Different sizes of the same wine are separate lines. Fill colour, region, country and grapes from what you know of the wine.",
    inputSchema: {
      producer: wineFields.producer,
      color,
      ...opt({ cuvee: wineFields.cuvee, vintage: wineFields.vintage, region: wineFields.region, country: wineFields.country, grapes: wineFields.grapes }, true),
      ...opt(bottleFields),
      marketPricePer75cl: z.number().min(0.5).max(100000).optional().describe("Known market price for a 75 cl bottle, in euros; kept as the first quote when the wine has none"),
      drinkFrom: vintage.optional().describe("First year of the drink window, when known"),
      drinkTo: vintage.optional().describe("Last year of the drink window, when known"),
    },
  }, async ({ marketPricePer75cl, ...a }) => {
    const added = await addBottle(userId, { ...a, quantity: a.quantity ?? 1, marketPriceEur: marketPricePer75cl });
    onWrite();
    return text(added);
  });

  server.registerTool("update_bottle", {
    title: "Change a bottle line",
    description: "Changes one bottle line: quantity, size, price paid, purchase date, or the wine itself (producer, cuvée, vintage, colour, region…). Only the fields given change; null clears a cuvée, vintage, region, country, grapes or price.",
    inputSchema: {
      itemId,
      ...opt({ producer: wineFields.producer, color }),
      ...opt({ cuvee: wineFields.cuvee, vintage: wineFields.vintage, region: wineFields.region, country: wineFields.country, grapes: wineFields.grapes, purchasePrice: bottleFields.purchasePrice }, true),
      ...opt({ quantity: bottleFields.quantity, volumeMl: bottleFields.volumeMl, purchaseDate: bottleFields.purchaseDate }),
    },
  }, async ({ itemId: id, ...patch }) => {
    const updated = await updateBottle(userId, id, patch);
    if (!updated) return text(NOT_FOUND, true);
    onWrite();
    return text(updated);
  });

  server.registerTool("drink_bottle", {
    title: "Drink a bottle",
    description: "Takes bottles out of a line because they were drunk. At zero the line moves to the drunk list.",
    inputSchema: { itemId, count: z.number().int().min(1).max(999).optional().describe("Default 1") },
  }, async (a) => {
    const left = await drinkBottle(userId, a.itemId, a.count ?? 1);
    if (!left) return text(NOT_FOUND, true);
    onWrite();
    return text({ quantityLeft: left.quantity });
  });

  server.registerTool("remove_bottle", {
    title: "Remove a bottle line",
    description: "Deletes a bottle line from the cellar (a mistake, a gift…), with its place in the racks. To record a bottle that was drunk, use drink_bottle instead.",
    inputSchema: { itemId },
    annotations: { destructiveHint: true },
  }, async (a) => {
    if (!(await removeBottle(userId, a.itemId))) return text(NOT_FOUND, true);
    onWrite();
    return text({ removed: true });
  });

  server.registerTool("rate_wine", {
    title: "Score a wine",
    description: "Sets the user's score for a wine, out of 5 in half points, with an optional tasting note and tasting date. Fields left out keep their value.",
    inputSchema: {
      wineId,
      rating: z.number().min(0.5).max(5),
      tastingNote: z.string().max(4000).nullable().optional(),
      tastedAt: isoDate.optional(),
    },
  }, async ({ wineId: id, ...r }) => {
    if (!(await getWineWithBottles(userId, id))) return text("No wine with this id.", true);
    await rateWine(userId, id, r);
    onWrite();
    return text({ rated: true });
  });

  server.registerTool("get_stats", {
    title: "Read the stats",
    description: "Totals of the bottles in the cellar: count, litres, value paid and estimated market value, and bottles by colour, region, vintage and drink window.",
    annotations: { readOnlyHint: true },
  }, async () => {
    const rows = (await cellarOf(userId)).filter((b) => b.status === "in_cellar");
    return text(cellarStats(rows.map((b) => ({ ...b, estimate: b.marketPricePer75cl })), new Date().getFullYear()));
  });

  server.registerTool("fetch_missing_photos", {
    title: "Fetch missing photos",
    description: "Starts, in the background, a web search for the bottle photos and drink windows the cellar still lacks, using the AI keys the user saved in the app's settings (`keys` says which are saved; photos need a Tavily key, or Claude alone with fewer results). Returns at once; `hasPhoto` in get_cellar and `withoutPhoto` in get_stats show the progress (about ten seconds a wine). New bottles get theirs automatically.",
    annotations: { readOnlyHint: false, idempotentHint: true },
  }, async () => {
    const r = await backfillCellar(userId);
    // Which keys are saved (never their values), so the assistant can say what is missing.
    const s = await getSettingsState(userId);
    const keys = { provider: s.provider, claude: s.hasAnthropic, mistral: s.hasMistral, gemini: s.hasGemini, tavily: s.hasTavily };
    if (r.started) return text({ started: true, wines: r.wines, keys });
    const why = {
      noKeys: "No AI key that can search the web is saved in the app's settings (a Claude key, or Mistral + Tavily).",
      running: "A search is already running.",
      nothingMissing: "Every wine already has its photo and drink window.",
    }[r.reason];
    return text({ started: false, reason: why, keys });
  });

  return server;
}
