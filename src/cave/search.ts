import { normalize } from "@/lib/normalize";

/** Keeps the items whose text holds every word typed, in any order; accents and case do not count. */
export function searchByWords<T>(items: T[], query: string, textOf: (item: T) => string): T[] {
  const words = normalize(query).split(" ").filter(Boolean);
  if (words.length === 0) return items;
  return items.filter((item) => {
    const text = normalize(textOf(item));
    return words.every((w) => text.includes(w));
  });
}
