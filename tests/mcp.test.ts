import { describe, it, expect } from "vitest";
import { bearerToken, hashToken, newToken } from "@/mcp/token-format";
import { cellarStats } from "@/mcp/stats";
import { pickLang } from "@/i18n/dict";
import { cellarValue } from "@/price/valuation";

describe("MCP tokens", () => {
  it("reads a Bearer token and nothing else", () => {
    expect(bearerToken("Bearer abc")).toBe("abc");
    expect(bearerToken("bearer   abc")).toBe("abc");
    expect(bearerToken("Basic abc")).toBeNull();
    expect(bearerToken("Bearer")).toBeNull();
    expect(bearerToken(null)).toBeNull();
  });
  it("makes long, distinct tokens and stores only a hash", () => {
    const a = newToken();
    expect(a).toMatch(/^winerr_[A-Za-z0-9_-]{43}$/);
    expect(newToken()).not.toBe(a);
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(a)).not.toContain(a);
  });
});

describe("cellarStats", () => {
  const row = { color: "rouge", region: "Margaux", vintage: 2019, drinkFrom: 2024, drinkTo: 2034, volumeMl: 750 };
  it("counts bottles, litres and values, a magnum weighing double in the estimate", () => {
    const s = cellarStats([
      { ...row, quantity: 2, purchasePrice: 40, estimate: 50 },
      { ...row, quantity: 1, volumeMl: 1500, color: "effervescent", region: null, vintage: null, purchasePrice: null, estimate: 30, drinkFrom: null, drinkTo: null },
    ], 2026);
    expect(s.bottles).toBe(3);
    expect(s.references).toBe(2);
    expect(s.litres).toBe(3);
    expect(s.purchaseValueEur).toBe(80);
    expect(s.estimatedValueEur).toBe(160);
    expect(s.byColor).toEqual({ rouge: 2, effervescent: 1 });
    expect(s.byRegion).toEqual({ Margaux: 2, unknown: 1 });
    expect(s.byDrinkWindow).toEqual({ ready: 2, unknown: 1 });
  });
});

describe("cellarValue", () => {
  it("scales the 75 cl quote by the bottle size", () => {
    expect(cellarValue([{ quantity: 1, purchasePrice: 40, estimate: 30, volumeMl: 1500 }]).estimated).toBe(60);
    expect(cellarValue([{ quantity: 2, purchasePrice: null, estimate: 30 }]).estimated).toBe(60);
  });
});

describe("pickLang", () => {
  it("keeps the stored choice, else follows the browser, else English", () => {
    expect(pickLang("fr", "en-GB")).toBe("fr");
    expect(pickLang(undefined, "de-DE,fr;q=0.8,en;q=0.5")).toBe("fr");
    expect(pickLang("xx", "en-US")).toBe("en");
    expect(pickLang(undefined, "de")).toBe("en");
    expect(pickLang(undefined, null)).toBe("en");
  });
});
