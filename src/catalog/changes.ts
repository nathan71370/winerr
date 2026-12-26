import { normalize } from "@/lib/normalize";

export type WineDetails = {
  region: string | null;
  country: string | null;
  color: "rouge" | "blanc" | "rose" | "effervescent" | null;
  grapes: string | null;
};
const FIELDS = ["region", "country", "color", "grapes"] as const;

/**
 * The wine details an edit really changes: given in the patch and different
 * from the current value. An emptied field becomes null, except the colour,
 * which every wine keeps.
 */
export function changedWineDetails(current: WineDetails, patch: { [K in keyof WineDetails]?: WineDetails[K] }): Partial<WineDetails> {
  const changed: Record<string, string | null> = {};
  for (const k of FIELDS) {
    if (!(k in patch)) continue;
    const next = patch[k] || null;
    if (next === current[k] || (k === "color" && next === null)) continue;
    changed[k] = next;
  }
  return changed as Partial<WineDetails>;
}

/** What must be looked up again after these details changed. */
export type RefreshScope = "none" | "window" | "all";

/**
 * A new colour makes it another wine: photo, quote, score and drink window all
 * go. Region and grapes only weigh on the drink window; the country on nothing.
 */
export function refreshScope(changed: Partial<WineDetails>): RefreshScope {
  if ("color" in changed) return "all";
  return "region" in changed || "grapes" in changed ? "window" : "none";
}

type Naming = { producer: string; cuvee: string | null };

/**
 * The names as retyped, when only their writing changed (case, accents,
 * punctuation): the catalogue sees the same wine, so its sheet is renamed.
 */
export function renamedWine(current: Naming, next: { producer?: string | null; cuvee?: string | null }): Partial<Naming> {
  const out: Partial<Naming> = {};
  const producer = next.producer?.trim();
  if (producer && producer !== current.producer && normalize(producer) === normalize(current.producer)) out.producer = producer;
  if ("cuvee" in next) {
    const cuvee = next.cuvee?.trim() || null;
    if (cuvee !== current.cuvee && normalize(cuvee) === normalize(current.cuvee)) out.cuvee = cuvee;
  }
  return out;
}
