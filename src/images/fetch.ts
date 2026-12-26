// Bottle photos fetched by the server itself, so a bottle gets one however it
// was added (the app's form, the MCP server, an import).
import { claudeOptions, canSearchWeb } from "@/ai";
import { claudeBottlePhoto, claudePickPhoto } from "@/ai/claude";
import { FETCH_HEADERS, fetchOgImage, isPublicHttps, pageList } from "@/ai/og-image";
import { createTavilyImageSearch } from "@/ai/tavily";
import type { AIConfig } from "@/ai/types";
import { colorWord } from "@/catalog/color-word";

type FetchFn = typeof fetch;
export type Picture = { base64: string; mime: string };
type WineRef = { producer: string; cuvee?: string | null; vintage?: number | null; color?: string | null };

const MIN_BYTES = 4_000; // below this it is an icon or a tracking pixel
const MAX_BYTES = 3_000_000;

/** Downloads an image. https, public host, no redirect, 8 s, size-capped; null on any failure. */
export async function downloadImage(url: string, fetchFn: FetchFn = fetch): Promise<Picture | null> {
  try {
    if (!isPublicHttps(url)) return null;
    const r = await fetchFn(url, { redirect: "error", signal: AbortSignal.timeout(8_000), headers: FETCH_HEADERS });
    const mime = (r.headers.get("content-type") ?? "").split(";")[0].trim();
    if (!r.ok || !mime.startsWith("image/") || mime === "image/svg+xml") return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < MIN_BYTES || buf.length > MAX_BYTES) return null;
    return { base64: buf.toString("base64"), mime };
  } catch {
    return null;
  }
}

/** Downloads the candidates in order and keeps the first `max` that are real pictures. */
export async function pictures(urls: string[], max: number, fetchFn: FetchFn = fetch): Promise<Picture[]> {
  const out: Picture[] = [];
  for (const url of [...new Set(urls)].slice(0, max * 3)) {
    const picture = await downloadImage(url, fetchFn);
    if (picture) out.push(picture);
    if (out.length >= max) break;
  }
  return out;
}

/** The og:image of each page, for shops that let a server read their pages (many do not). */
export async function pageImages(pages: string[], fetchFn: FetchFn = fetch): Promise<string[]> {
  const found = await Promise.all([...new Set(pages)].slice(0, 5).map((p) => fetchOgImage(p, fetchFn)));
  return found.filter((u): u is string => !!u);
}

const CLAUDE_READS = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);
const MAX_CANDIDATES = 4;

/**
 * Looks a bottle photo up on the web with the account's keys; null when none
 * is found. Candidates come from Tavily's image search when the account has a
 * Tavily key, and from the pages Claude's own web search finds. With Claude,
 * the model then looks at them and picks the one that shows this wine, if any.
 */
export async function findWinePicture(wine: WineRef, config: AIConfig, fetchFn: FetchFn = fetch): Promise<Picture | null> {
  const claude = claudeOptions(config);
  const name = [wine.producer, wine.cuvee ?? "", wine.vintage ?? ""].filter(Boolean).join(" ");
  let candidates: Picture[] = [];

  if (config.tavilyApiKey) {
    try {
      const urls = await createTavilyImageSearch({ apiKey: config.tavilyApiKey, fetchFn })(`${name} bouteille vin ${colorWord(wine.color)}`.trim());
      candidates = await pictures(urls, MAX_CANDIDATES, fetchFn);
    } catch (e) {
      console.error("[image] Tavily search failed", e);
    }
  }
  if (candidates.length === 0 && claude) {
    const answer = await claudeBottlePhoto(wine, claude);
    if (answer) {
      const direct = (answer.json as { imageUrl?: unknown }).imageUrl;
      const fromPages = await pageImages([...pageList(answer.json), ...answer.urls], fetchFn);
      candidates = await pictures([...(typeof direct === "string" ? [direct] : []), ...fromPages], MAX_CANDIDATES, fetchFn);
    }
  }
  if (candidates.length === 0) return null;
  if (!claude) return candidates[0];

  const readable = candidates.filter((p) => CLAUDE_READS.has(p.mime));
  if (readable.length === 0) return null;
  const index = await claudePickPhoto(wine, readable, claude);
  return index == null ? null : readable[index];
}

/**
 * Gives a wine its photo when it has none. Fire-and-forget: never throws.
 * True when a photo was stored. A search that finds nothing is remembered, and
 * not run again unless `force` (the "search the web" button) asks for it.
 * With `replace`, a wine that has a photo gets the one found instead, if any.
 */
export async function refreshWineImage(wineId: string, config: AIConfig | null, { force = false, replace = false } = {}): Promise<boolean> {
  try {
    if (!canSearchWeb(config)) return false;
    const { eq } = await import("drizzle-orm");
    const { db } = await import("@/db");
    const { wines } = await import("@/db/schema");
    const { wineImageDate, setWineImage, markPhotoSearched } = await import("./store");

    const before = await wineImageDate(wineId);
    if (before && !replace) return false;
    const wine = (await db.select().from(wines).where(eq(wines.id, wineId)).limit(1))[0];
    if (!wine || (wine.photoSearchedAt && !force && !replace)) return false;
    const picture = await findWinePicture(wine, config);
    // The sheet was corrected while this search ran: its answer is for the
    // former wine, and the correction started a search of its own.
    const now = (await db.select({ color: wines.color }).from(wines).where(eq(wines.id, wineId)).limit(1))[0];
    if (now?.color !== wine.color) return false;
    if (!picture) {
      await markPhotoSearched(wineId);
      return false;
    }
    // The app's form may have stored the user's own photo meanwhile: keep that one.
    if ((await wineImageDate(wineId))?.getTime() !== before?.getTime()) return false;
    await setWineImage(wineId, picture.base64, picture.mime, "web");
    return true;
  } catch (e) {
    console.error("[image] refresh failed", e);
    return false;
  }
}
