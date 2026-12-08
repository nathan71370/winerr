import { describe, it, expect } from "vitest";
import { drinkStatus, drinkLabel } from "@/cellar/drink-status";
import { DICTS } from "@/i18n/dict";

describe("drinkStatus", () => {
  it("returns null when no window", () => {
    expect(drinkStatus(null, null, 2026)).toBeNull();
    expect(drinkStatus(2026, null, 2026)).toBeNull();
  });
  it("is 'young' before the window opens", () => {
    const s = drinkStatus(2030, 2040, 2026)!;
    expect(s.key).toBe("young");
    expect(drinkLabel(DICTS.fr, s)).toContain("Trop jeune");
    expect(drinkLabel(DICTS.en, s)).toContain("2030");
  });
  it("is 'ready' inside the window, comfortably before the end", () => {
    const s = drinkStatus(2024, 2034, 2026)!;
    expect(s.key).toBe("ready");
  });
  it("is 'soon' within the last two years of the window", () => {
    const s = drinkStatus(2018, 2027, 2026)!;
    expect(s.key).toBe("soon");
    expect(drinkLabel(DICTS.fr, s)).toContain("2027");
  });
  it("is 'past' after the window closes", () => {
    const s = drinkStatus(2010, 2020, 2026)!;
    expect(s.key).toBe("past");
  });
});
