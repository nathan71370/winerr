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
