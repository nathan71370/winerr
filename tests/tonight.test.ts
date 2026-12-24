import { describe, it, expect } from "vitest";
import { bottlePrice, draw, parseFilters, pool, type TonightRow } from "@/tonight/tonight";

const YEAR = 2026;
let n = 0;
const row = (over: Partial<TonightRow>): TonightRow => ({
  itemId: `item-${++n}`, wineId: `wine-${n}`, status: "in_cellar", quantity: 1, volumeMl: 750,
  purchasePrice: "20", color: "rouge", drinkFrom: 2024, drinkTo: 2030, ...over,
});
const none = new Map<string, number | null>();
const any = { color: null, maxPrice: null };

describe("parseFilters", () => {
  it("keeps a known colour and a positive price", () => {
    expect(parseFilters("blanc", "25")).toEqual({ color: "blanc", maxPrice: 25 });
    expect(parseFilters("rouge", "12,5")).toEqual({ color: "rouge", maxPrice: 12.5 });
    expect(parseFilters("rose", 30)).toEqual({ color: "rose", maxPrice: 30 });
  });
  it("reads anything else as no filter", () => {
    expect(parseFilters("", "")).toEqual(any);
    expect(parseFilters("orange", "abc")).toEqual(any);
    expect(parseFilters(null, -5)).toEqual(any);
    expect(parseFilters(["rouge"], { n: 1 })).toEqual(any);
    expect(parseFilters("rouge", "0").maxPrice).toBeNull();
  });
});

describe("bottlePrice", () => {
  it("takes the price paid first", () => {
    expect(bottlePrice({ purchasePrice: "18.50", volumeMl: 750 }, 40)).toEqual({ price: 18.5, estimated: false });
  });
  it("falls back on the estimate, scaled to the bottle's size", () => {
    expect(bottlePrice({ purchasePrice: null, volumeMl: 1500 }, 30)).toEqual({ price: 60, estimated: true });
    expect(bottlePrice({ purchasePrice: "", volumeMl: 750 }, 30)).toEqual({ price: 30, estimated: true });
  });
  it("says nothing when nothing is known", () => {
    expect(bottlePrice({ purchasePrice: null, volumeMl: 750 }, null)).toBeNull();
    expect(bottlePrice({ purchasePrice: null, volumeMl: 750 }, undefined)).toBeNull();
  });
});

describe("pool", () => {
  it("keeps only the bottles at their peak and still in the cellar", () => {
    const rows = [
      row({ wineId: "ready" }),
      row({ wineId: "soon", drinkTo: 2027 }),
      row({ wineId: "young", drinkFrom: 2029, drinkTo: 2035 }),
      row({ wineId: "past", drinkFrom: 2015, drinkTo: 2020 }),
      row({ wineId: "unknown", drinkFrom: null, drinkTo: null }),
      row({ wineId: "drunk", status: "drunk" }),
      row({ wineId: "gone", quantity: 0 }),
    ];
    expect(pool(rows, none, any, YEAR).map((c) => c.row.wineId)).toEqual(["ready", "soon"]);
  });
  it("filters on the colour", () => {
    const rows = [row({ wineId: "r" }), row({ wineId: "b", color: "blanc" }), row({ wineId: "x", color: null })];
    expect(pool(rows, none, { color: "blanc", maxPrice: null }, YEAR).map((c) => c.row.wineId)).toEqual(["b"]);
    expect(pool(rows, none, any, YEAR)).toHaveLength(3);
  });
  it("never goes over the price, the limit itself included", () => {
    const rows = [row({ wineId: "a", purchasePrice: "15" }), row({ wineId: "b", purchasePrice: "25" }), row({ wineId: "c", purchasePrice: "25.01" })];
    expect(pool(rows, none, { color: null, maxPrice: 25 }, YEAR).map((c) => c.row.wineId)).toEqual(["a", "b"]);
  });
  it("uses the estimate when no price was typed, and leaves an unknown price out of a limited draw", () => {
    const rows = [row({ wineId: "est", purchasePrice: null }), row({ wineId: "dear", purchasePrice: null }), row({ wineId: "blank", purchasePrice: null })];
    const estimates = new Map<string, number | null>([["est", 18], ["dear", 90], ["blank", null]]);
    const limited = pool(rows, estimates, { color: null, maxPrice: 30 }, YEAR);
    expect(limited.map((c) => c.row.wineId)).toEqual(["est"]);
    expect(limited[0]).toMatchObject({ price: 18, estimated: true });
    expect(pool(rows, estimates, any, YEAR).map((c) => c.row.wineId)).toEqual(["est", "dear", "blank"]);
  });
  it("adds up the lines of one wine and keeps only the ones that fit", () => {
    const rows = [
      row({ itemId: "i1", wineId: "w", quantity: 2, purchasePrice: "30" }),
      row({ itemId: "i2", wineId: "w", quantity: 3, purchasePrice: "22" }),
      row({ itemId: "i3", wineId: "w", quantity: 1, volumeMl: 1500, purchasePrice: "70" }),
    ];
    const [all] = pool(rows, none, any, YEAR);
    expect(all).toMatchObject({ quantity: 6, price: 22, itemIds: ["i1", "i2", "i3"] });
    const [cheap] = pool(rows, none, { color: null, maxPrice: 40 }, YEAR);
    expect(cheap).toMatchObject({ quantity: 5, price: 22, itemIds: ["i1", "i2"] });
    expect(cheap.row.itemId).toBe("i2");
  });
});

describe("draw", () => {
  const list = ["a", "b", "c"].map((wineId) => ({ row: { wineId } }));
  it("draws nothing from nothing", () => {
    expect(draw([], [])).toBeNull();
  });
  it("draws with the random number given", () => {
    expect(draw(list, [], () => 0)?.pick.row.wineId).toBe("a");
    expect(draw(list, [], () => 0.5)?.pick.row.wineId).toBe("b");
    expect(draw(list, [], () => 0.999)?.pick.row.wineId).toBe("c");
    expect(draw(list, [], () => 1)?.pick.row.wineId).toBe("c");
  });
  it("never shows again a wine already seen while another is left", () => {
    for (let i = 0; i < 50; i++) {
      const r = draw(list, ["a", "c"]);
      expect(r?.pick.row.wineId).toBe("b");
      expect(r?.restarted).toBe(false);
    }
  });
  it("starts the round again once all were shown, not with the one on screen", () => {
    for (let i = 0; i < 50; i++) {
      const r = draw(list, ["a", "b", "c"]);
      expect(r?.restarted).toBe(true);
      expect(r?.pick.row.wineId).not.toBe("c");
    }
  });
  it("hands back the only wine when there is one", () => {
    const one = [{ row: { wineId: "a" } }];
    expect(draw(one, [])).toEqual({ pick: one[0], restarted: false });
    expect(draw(one, ["a"])).toEqual({ pick: one[0], restarted: true });
  });
  it("ignores seen wines that are no longer in the list", () => {
    expect(draw(list, ["zzz"], () => 0)).toEqual({ pick: list[0], restarted: false });
  });
});
