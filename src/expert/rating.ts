// An expert rating: the score a critic or a guide published for a wine, always
// kept with who gave it and, when known, the page it was read on.
import { z } from "zod";

/** The scales critics publish on: /100 (Parker, Wine Spectator…) and /20 (RVF, Jancis Robinson…). */
export const SCALES = [100, 20] as const;
export type Scale = (typeof SCALES)[number];

export type ExpertRating = { score: number; scale: Scale; critic: string; sourceUrl: string | null; vintage: number | null };

const looseNumber = z.preprocess((v) => {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  // "16,5/20" or "92 pts": the first number of the text.
  const m = String(v).replace(",", ".").match(/\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}, z.number().nullable());

const looseText = z.preprocess((v) => {
  if (v == null) return null;
  const s = String(v).trim();
  return s || null;
}, z.string().nullable());

export const expertAnswerSchema = z.object({ score: looseNumber, scale: looseNumber, critic: looseText });

/** Nobody publishes under 50/100 or 5/20: such a number is something else (a price, a year, a rank). */
export function saneScore(score: number, scale: number): scale is Scale {
  if (scale === 100) return score >= 50 && score <= 100;
  if (scale === 20) return score >= 5 && score <= 20;
  return false;
}

/** An http(s) address, or null. */
export function httpUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString().slice(0, 500) : null;
  } catch {
    return null;
  }
}

/** Score, scale and critic out of a model's JSON, or null when anything is missing or absurd. */
export function parseExpertAnswer(json: unknown): Omit<ExpertRating, "sourceUrl" | "vintage"> | null {
  const parsed = expertAnswerSchema.safeParse(json);
  if (!parsed.success) return null;
  const { score, scale, critic } = parsed.data;
  if (score == null || scale == null || !critic) return null;
  if (!saneScore(score, scale)) return null;
  return { score: Math.round(score * 10) / 10, scale, critic: critic.slice(0, 80) };
}

/** A vintage out of loose text ("2019", 2019), or null when it is not a plausible year. */
export function parseVintage(raw: unknown): number | null {
  const year = typeof raw === "number" ? raw : typeof raw === "string" && /^\s*\d{4}\s*$/.test(raw) ? Number(raw) : NaN;
  return Number.isInteger(year) && year >= 1800 && year <= new Date().getFullYear() ? year : null;
}

/** The year to show beside a score given to another vintage than the wine's; null when there is nothing to say. */
export const otherVintage = (rated: number | null, wine: number | null): number | null => (rated !== null && rated !== wine ? rated : null);

/** True when the text really shows this score ("92", "16,5", "16.5"), not as part of a longer number. */
export function textShowsScore(text: string, score: number): boolean {
  const [int, dec] = String(score).split(".");
  const pattern = dec ? `${int}[.,]${dec}` : `${int}(?:[.,]0)?`;
  return new RegExp(`(?<![\\d.,])${pattern}(?![.,]?\\d)`).test(text);
}

const host = (url: string): string | null => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
};
const bare = (url: string) => url.replace(/#.*$/, "").replace(/\/$/, "");

/**
 * The page a model names as its source, only if the search really returned it
 * (the same page, or failing that a page of the same site). A source the
 * search never saw is an invention: null.
 */
export function searchedSource(named: unknown, searched: string[]): string | null {
  const url = httpUrl(named);
  if (!url) return null;
  const same = searched.find((s) => bare(s) === bare(url));
  if (same) return httpUrl(same);
  const h = host(url);
  const sameSite = h ? searched.find((s) => host(s) === h) : undefined;
  return sameSite ? httpUrl(sameSite) : null;
}

/** "92/100", "16,5/20". */
export function formatScore(score: number, scale: number, locale: string): string {
  return `${score.toLocaleString(locale, { maximumFractionDigits: 1 })}/${scale}`;
}

/** What the manual form sends, checked. */
export function parseManualRating(input: { score: unknown; scale: unknown; critic: unknown; url: unknown; vintage?: unknown }): ExpertRating | null {
  const rating = parseExpertAnswer(input);
  if (!rating) return null;
  const given = typeof input.url === "string" && input.url.trim() !== "";
  const sourceUrl = httpUrl(input.url);
  if (given && !sourceUrl) return null;
  const vintage = parseVintage(input.vintage);
  if (typeof input.vintage === "string" && input.vintage.trim() !== "" && vintage === null) return null;
  return { ...rating, sourceUrl, vintage };
}
