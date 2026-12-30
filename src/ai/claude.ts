// Claude (Anthropic) as the account's AI: label reading, drink windows, and —
// with its server-side web search — web details, market prices and bottle
// photos, so no separate search key is needed.
import Anthropic from "@anthropic-ai/sdk";
import { colorWord } from "@/catalog/color-word";
import {
  labelExtractionSchema,
  drinkWindowSchema,
  type AIProvider,
  type WineForWindow,
} from "./types";

const DEFAULT_MODEL = "claude-opus-5-6";
const MAX_RESUMES = 3;

/** The part of the SDK client used here; tests pass a fake. */
export type ClaudeClient = { messages: Pick<Anthropic["messages"], "create"> };
export type ClaudeOptions = { apiKey: string; model?: string; client?: ClaudeClient };
export type ClaudeAnswer = { json: unknown; urls: string[] };

type Effort = "low" | "medium";
type ImageMime = "image/jpeg" | "image/png" | "image/gif" | "image/webp";

export function claudeModel(): string {
  return process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
}

/** The JSON object in a reply that may wrap it in prose or a code fence. */
export function firstJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("Claude: no JSON in the reply");
  return JSON.parse(text.slice(start, end + 1));
}

/**
 * One question, one JSON answer. With `search`, Claude may search the web
 * first; `urls` are then the pages it found, best first.
 */
export async function askClaude(
  opts: ClaudeOptions,
  content: Anthropic.MessageParam["content"],
  { search = false, effort = "low" as Effort, system = undefined as string | undefined } = {},
): Promise<ClaudeAnswer | null> {
  const client: ClaudeClient = opts.client ?? new Anthropic({ apiKey: opts.apiKey });
  const messages: Anthropic.MessageParam[] = [{ role: "user", content }];
  const urls: string[] = [];
  let text = "";

  for (let turn = 0; ; turn++) {
    const res = await client.messages.create({
      model: opts.model ?? claudeModel(),
      max_tokens: 16000,
      output_config: { effort },
      ...(system ? { system } : {}),
      ...(search ? { tools: [{ type: "web_search_20260209" as const, name: "web_search" as const, max_uses: 3 }] } : {}),
      messages,
    });
    for (const block of res.content) {
      if (block.type === "text") text += block.text;
      // A failed search carries an error object instead of a list of results.
      if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
        for (const r of block.content) if (r.type === "web_search_result") urls.push(r.url);
      }
    }
    if (res.stop_reason === "refusal") return null;
    // A long search pauses the turn: sending it back as is lets the server resume.
    if (res.stop_reason === "pause_turn" && turn < MAX_RESUMES) {
      messages[1] = { role: "assistant", content: res.content as Anthropic.ContentBlockParam[] };
      text = "";
      continue;
    }
    break;
  }
  return { json: firstJson(text), urls: [...new Set(urls)] };
}

const JSON_ONLY = " Réponds UNIQUEMENT avec un objet JSON, sans texte autour.";

export function createClaudeProvider(opts: ClaudeOptions): AIProvider {
  return {
    async identifyLabel(imageBase64: string, mimeType: string) {
      const answer = await askClaude(opts, [
        { type: "image", source: { type: "base64", media_type: mimeType as ImageMime, data: imageBase64 } },
        {
          type: "text",
          text:
            "Identifie ce vin à partir de la photo d'étiquette. Champs : producer (domaine/producteur), " +
            "cuvee (nom de la cuvée), vintage (millésime en nombre entier), region, country, " +
            "color parmi rouge|blanc|rose|effervescent, grapes (cépages), et confidence entre 0 et 1. " +
            "Mets null pour tout champ inconnu." + JSON_ONLY,
        },
      ]);
      if (!answer) throw new Error("Claude: refused");
      return labelExtractionSchema.parse(answer.json);
    },

    async estimateDrinkWindow(wine: WineForWindow) {
      const answer = await askClaude(
        opts,
        "Estime la fenêtre de dégustation optimale (en années) pour ce vin, en raisonnant par cépage, " +
          "région, producteur et millésime. Champs : from (année de début), to (année de fin), " +
          "confidence entre 0 et 1." + JSON_ONLY + "\nVin : " + JSON.stringify(wine),
      );
      if (!answer) return null;
      const parsed = drinkWindowSchema.safeParse(answer.json);
      return parsed.success ? parsed.data : null;
    },

    async askJson(instructions: string, data: string) {
      const answer = await askClaude(opts, data, { system: instructions + JSON_ONLY });
      return answer ? answer.json : null;
    },
  };
}

type WineRef = { producer: string; cuvee?: string | null; vintage?: number | null; color?: string | null };

// The colour matters: many estates sell a red and a white under one name.
const label = (w: WineRef) =>
  [w.producer, w.cuvee, w.vintage, colorWord(w.color) && `(vin ${colorWord(w.color)})`].filter(Boolean).join(" ");

/** Web details of a wine (region, grapes, drink window, price, pages that show the bottle). */
export function claudeEnrich(wine: WineRef, opts: ClaudeOptions): Promise<ClaudeAnswer | null> {
  return askClaude(
    opts,
    `Cherche sur le web ce vin : ${label(wine)}. Champs : region, country, grapes, ` +
      "description (2 phrases max, en français), drinkFrom (année en nombre), drinkTo (année en nombre), " +
      "priceEur (nombre, prix indicatif d'une bouteille de 75 cl en euros), " +
      "imageUrl (URL directe d'une photo de la bouteille, ou null), " +
      "pages (liste d'URL de fiches produit de ce vin précis, chez le producteur ou un caviste). " +
      "Mets null pour toute valeur inconnue." + JSON_ONLY,
    { search: true, effort: "medium" },
  );
}

/** Current market price of one 75 cl bottle. */
export function claudePrice(wine: WineRef, opts: ClaudeOptions): Promise<ClaudeAnswer | null> {
  return askClaude(
    opts,
    `Cherche sur le web le prix de marché actuel d'UNE bouteille de 75 cl de ce vin : ${label(wine)}. ` +
      "Champs : estimate (nombre, prix typique en euros), low (bas de fourchette), high (haut de fourchette), " +
      'currency ("EUR"), source (nom de domaine de la meilleure source). Mets null pour toute valeur inconnue.' +
      JSON_ONLY,
    { search: true, effort: "low" },
  );
}

/** A score published by a critic or a guide for this wine, with the page it is written on. */
export function claudeExpertRating(wine: WineRef, opts: ClaudeOptions): Promise<ClaudeAnswer | null> {
  return askClaude(
    opts,
    `Cherche sur le web une note publiée par un critique ou un guide de vin reconnu (Wine Spectator, ` +
      `Robert Parker / Wine Advocate, James Suckling, Decanter, Jancis Robinson, Vinous, La RVF, Bettane+Desseauve…) ` +
      `pour ce vin : ${label(wine)}` + (wine.vintage ? `. Cherche d'abord le millésime ${wine.vintage} ; si aucun critique ne l'a noté, prends la note d'un autre millésime du même vin, le plus proche. ` : ". ") +
      "La fiche d'un caviste qui cite la note d'un critique convient comme source ; les avis de clients et les notes sur 5 ne comptent pas. " +
      "Champs : score (nombre), scale (100 ou 20), critic (nom du critique ou du guide), vintage (année du millésime noté), " +
      "url (URL de la page trouvée où cette note est écrite). " +
      "N'invente rien : si tu ne trouves aucune note publiée pour ce vin, mets null partout." + JSON_ONLY,
    { search: true, effort: "low" },
  );
}

/**
 * Which of these pictures shows the bottle? The index of the best one, or null
 * when none shows this wine (a wrong photo is worse than none).
 */
export async function claudePickPhoto(
  wine: WineRef,
  pictures: { base64: string; mime: string }[],
  opts: ClaudeOptions,
): Promise<number | null> {
  const answer = await askClaude(opts, [
    ...pictures.flatMap((p, i): Anthropic.ContentBlockParam[] => [
      { type: "text", text: `Image ${i} :` },
      { type: "image", source: { type: "base64", media_type: p.mime as ImageMime, data: p.base64 } },
    ]),
    {
      type: "text",
      text:
        `Laquelle de ces images montre le mieux une bouteille de ce vin : ${label(wine)} ? ` +
        "Il faut le bon producteur, la bonne cuvée" + (colorWord(wine.color) ? " et la bonne couleur de vin" : "") + " ; un autre millésime convient. Préfère une bouteille entière, " +
        "seule, sur fond neutre. Champs : index (numéro de l'image, ou null si aucune ne montre ce vin)." + JSON_ONLY,
    },
  ]);
  const index = (answer?.json as { index?: unknown } | undefined)?.index;
  return typeof index === "number" && Number.isInteger(index) && index >= 0 && index < pictures.length ? index : null;
}

/** Where a photo of the bottle can be found. */
export function claudeBottlePhoto(wine: WineRef, opts: ClaudeOptions): Promise<ClaudeAnswer | null> {
  return askClaude(
    opts,
    `Cherche sur le web une photo de la bouteille de ce vin : ${label(wine)}. ` +
      "Champs : imageUrl (URL directe en https d'une photo de la bouteille, ou null), " +
      "pages (liste d'URL de fiches produit de ce vin précis, chez le producteur ou un caviste, " +
      "les plus fiables d'abord). Un autre millésime du même vin convient." + JSON_ONLY,
    { search: true, effort: "low" },
  );
}
