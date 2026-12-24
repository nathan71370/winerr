import { describe, it, expect } from "vitest";
import { canMarkRebuy, lastPaid, leftInCellar, type BottleLine } from "@/rebuy/rebuy";

const line = (over: Partial<BottleLine>): BottleLine => ({
  status: "drunk", quantity: 0, volumeMl: 750, purchasePrice: null, purchaseDate: null, createdAt: new Date("2026-01-01"), ...over,
});

describe("canMarkRebuy", () => {
  it("offers the mark once the last bottle is gone", () => {
    expect(canMarkRebuy([line({})])).toBe(true);
    expect(canMarkRebuy([line({}), line({})])).toBe(true);
  });
  it("refuses a wine the member never had", () => {
    expect(canMarkRebuy([])).toBe(false);
  });
  it("refuses while a bottle is left", () => {
    expect(canMarkRebuy([line({}), line({ status: "in_cellar", quantity: 1 })])).toBe(false);
    expect(leftInCellar([line({ status: "in_cellar", quantity: 2 }), line({ status: "in_cellar", quantity: 3 }), line({ quantity: 4 })])).toBe(5);
  });
  it("counts an in-cellar line at zero as gone", () => {
    expect(canMarkRebuy([line({ status: "in_cellar", quantity: 0 })])).toBe(true);
  });
});

describe("lastPaid", () => {
  it("takes the most recent purchase that has a price", () => {
    const paid = lastPaid([
      line({ purchasePrice: "18.50", purchaseDate: "2024-03-02" }),
      line({ purchasePrice: "24.00", purchaseDate: "2025-11-20", volumeMl: 1500 }),
      line({ purchasePrice: null, purchaseDate: "2026-06-01" }),
    ]);
    expect(paid).toEqual({ price: 24, volumeMl: 1500, date: "2025-11-20" });
  });
  it("falls back on the date the line was added", () => {
    const paid = lastPaid([
      line({ purchasePrice: "10", purchaseDate: "2025-05-05", createdAt: new Date("2025-05-05T10:00:00Z") }),
      line({ purchasePrice: "12", purchaseDate: "2025-05-05", createdAt: new Date("2025-05-06T10:00:00Z") }),
    ]);
    expect(paid?.price).toBe(12);
    expect(lastPaid([line({ purchasePrice: "9" }), line({ purchasePrice: "11", createdAt: "2026-02-01T00:00:00Z" })])?.price).toBe(11);
  });
  it("has nothing to say without a price", () => {
    expect(lastPaid([])).toBeNull();
    expect(lastPaid([line({}), line({ purchasePrice: "" }), line({ purchasePrice: "abc" })])).toBeNull();
  });
  it("keeps a bottle that was a gift at 0", () => {
    expect(lastPaid([line({ purchasePrice: "0.00" })])).toEqual({ price: 0, volumeMl: 750, date: null });
  });
});
