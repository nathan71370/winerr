// Looks on the web for a score a critic or a guide published for a wine, with
// the account's own keys (same routes as src/price/lookup.ts): Claude searches
// by itself, the others go through Tavily search → Mistral JSON extraction.
// Null when keys are missing or nothing trustworthy is found.
// A rating is only kept with a source the search really returned, so the
// person can open the page and check it. When this vintage has no score, the
// nearest one that has is kept, with its year.
import { createTavilySearch } from "@/ai/tavily";
import { claudeOptions } from "@/ai";
import { claudeExpertRating } from "@/ai/claude";
import { colorWord } from "@/catalog/color-word";
import type { AIConfig } from "@/ai/types";
import { otherVintage, parseExpertAnswer, parseVintage, searchedSource, textShowsScore, httpUrl, type ExpertRating } from "./rating";

type WineRef = { producer: string; cuvee?: string | null; vintage?: number | null; color?: string | null };
export type FoundRating = ExpertRating & { sourceUrl: string };

/** The rating found, or null. Throws when the search itself broke, so that it can be tried again sooner. */
export async function searchExpertRating(wine: WineRef, config: AIConfig, fetchFn: typeof fetch = fetch): Promise<FoundRating | null> {
  if (!wine.producer) return null;
  const claude = claudeOptions(config);
  if (claude) {
    const answer = await claudeExpertRating(wine, claude);
    if (!answer) return null;
    const rating = parseExpertAnswer(answer.json);
    const { url, vintage: year } = answer.json as { url?: unknown; vintage?: unknown };
    const sourceUrl = searchedSource(url, answer.urls);
    const vintage = parseVintage(year);
    // A vintage wine's score must say which year it is for.
    if (!rating || !sourceUrl || (wine.vintage && !vintage)) return null;
    return { ...rating, sourceUrl, vintage };
  }

  const tavilyKey = config.tavilyApiKey;
  const mistralKey = config.mistralApiKey;
  if (!tavilyKey || !mistralKey) return null;

  const search = createTavilySearch({ apiKey: tavilyKey, fetchFn });
  const query = ["note", wine.producer, wine.cuvee ?? "", wine.vintage ?? "", colorWord(wine.color), "Parker Wine Spectator Suckling RVF /100 /20"]
    .filter(Boolean)
    .join(" ");
  const results = await search(query, 5);
  if (results.length === 0) return null;

  const context = results.map((r, i) => `[${i}] ${r.title}\n${r.url}\n${r.content.slice(0, 1500)}`).join("\n\n");
  const name = [wine.producer, wine.cuvee, wine.vintage, colorWord(wine.color)].filter(Boolean).join(" ");

  const res = await fetchFn("https://api.mistral.ai/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${mistralKey}` },
    body: JSON.stringify({
      model: process.env.MISTRAL_MODEL || "pixtral-12b-latest",
      messages: [
        {
          role: "user",
          content:
            `Dans ces extraits web, trouve une note publiée par un critique ou un guide de vin reconnu pour CE vin : ${name}` +
            (wine.vintage ? " (ce millésime de préférence ; à défaut, la note d'un autre millésime du même vin, le plus proche)" : "") + ". " +
            "Renvoie UNIQUEMENT un JSON {score (nombre), scale (100 ou 20), critic (nom du critique ou du guide), vintage (année du millésime noté), " +
            "index (numéro entre crochets de l'extrait où la note est écrite)}. " +
            "N'invente rien : si aucun extrait ne donne une telle note pour ce vin, mets null partout. " +
            "Les avis de clients et les notes sur 5 ne comptent pas.\n\nExtraits :\n" + context,
        },
      ],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) throw new Error(`Mistral error ${res.status}`);
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = json.choices?.[0]?.message?.content;
  if (!text) return null;
  const answer = JSON.parse(text) as { index?: unknown; vintage?: unknown };
  const rating = parseExpertAnswer(answer);
  if (!rating) return null;

  // The extract named as the source must exist and really show that score.
  const index = Number(answer.index);
  const from = Number.isInteger(index) ? results[index] : undefined;
  const sourceUrl = from ? httpUrl(from.url) : null;
  if (!from || !sourceUrl || !textShowsScore(`${from.title}\n${from.content}`, rating.score)) return null;
  const vintage = parseVintage(answer.vintage);
  if (wine.vintage && !vintage) return null;
  // Another year than the wine's must be written there too.
  const other = otherVintage(vintage, wine.vintage ?? null);
  if (other && !textShowsScore(`${from.title}\n${from.content}`, other)) return null;
  return { ...rating, sourceUrl, vintage };
}

/** The same, for callers that only want an answer: never throws, null on failure. */
export async function lookupExpertRating(wine: WineRef, config: AIConfig, fetchFn: typeof fetch = fetch): Promise<FoundRating | null> {
  try {
    return await searchExpertRating(wine, config, fetchFn);
  } catch (e) {
    console.error("[expert] lookup failed", e);
    return null;
  }
}
