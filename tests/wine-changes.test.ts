import { describe, expect, it } from "vitest";
import { changedWineDetails, refreshScope, renamedWine } from "@/catalog/changes";
import { updateBottleSchema } from "@/lib/validation";

const current = { region: "Rhône", country: "France", color: "blanc" as const, grapes: null };

describe("changedWineDetails", () => {
  it("returns a corrected colour, and only that", () => {
    expect(changedWineDetails(current, { ...current, color: "rouge" })).toEqual({ color: "rouge" });
  });
  it("leaves alone what the patch does not mention", () => {
    expect(changedWineDetails(current, {})).toEqual({});
  });
  it("clears a field emptied in the edit form", () => {
    const form = updateBottleSchema.parse({ itemId: "x", producer: "P", color: "blanc", region: "", country: "France", grapes: "" });
    expect(changedWineDetails(current, form)).toEqual({ region: null });
  });
  it("never clears the colour", () => {
    expect(changedWineDetails(current, { color: null })).toEqual({});
  });
});

describe("refreshScope", () => {
  it("looks everything up again for a new colour, the drink window alone for region or grapes", () => {
    expect(refreshScope({ color: "rouge", region: null })).toBe("all");
    expect(refreshScope({ grapes: "Syrah" })).toBe("window");
    expect(refreshScope({ region: null })).toBe("window");
    expect(refreshScope({ country: "Italie" })).toBe("none");
    expect(refreshScope({})).toBe("none");
  });
});

describe("renamedWine", () => {
  const wine = { producer: "Chateau Moly", cuvee: "clos du roy" };
  it("keeps a name retyped with other accents, case or punctuation", () => {
    expect(renamedWine(wine, { producer: "Château Moly", cuvee: "Clos du Roy" })).toEqual({ producer: "Château Moly", cuvee: "Clos du Roy" });
  });
  it("ignores unchanged, absent and really different names", () => {
    expect(renamedWine(wine, {})).toEqual({});
    expect(renamedWine(wine, { producer: "Chateau Moly", cuvee: "Autre" })).toEqual({});
    expect(renamedWine({ producer: "P", cuvee: null }, { producer: "P", cuvee: undefined })).toEqual({});
  });
});
