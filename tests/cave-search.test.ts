import { describe, expect, it } from "vitest";
import { searchByWords } from "@/cave/search";

const wines = ["Domaine d’Été Les Hauts 2019 Rouge", "Château Essai Brut Effervescent", "Domaine Essai 2022 Blanc"];
const find = (q: string) => searchByWords(wines, q, (w) => w);

describe("searchByWords", () => {
  it("returns everything for an empty search", () => expect(find("  ")).toEqual(wines));
  it("ignores accents and case", () => expect(find("CHATEAU")).toEqual([wines[1]]));
  it("wants every word, in any order, even cut short", () => expect(find("2022 ess")).toEqual([wines[2]]));
  it("returns nothing when a word is missing", () => expect(find("essai 2019")).toEqual([]));
});
