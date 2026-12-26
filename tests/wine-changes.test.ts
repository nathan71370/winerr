import { describe, expect, it } from "vitest";
import { changedWineDetails } from "@/catalog/changes";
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
