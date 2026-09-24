import { describe, it, expect } from "vitest";
import { appSlug, canUseApp } from "@/auth/access";

describe("appSlug", () => {
  it("defaults to winerr", () => {
    expect(appSlug({})).toBe("winerr");
    expect(appSlug({ AUTH_APP_SLUG: "   " })).toBe("winerr");
  });

  it("follows AUTH_APP_SLUG when the catalogue card has another id", () => {
    expect(appSlug({ AUTH_APP_SLUG: " 3f2a-uuid " })).toBe("3f2a-uuid");
  });
});

describe("canUseApp", () => {
  it("lets in someone whose group the app is open to", () => {
    expect(canUseApp({ isAdmin: false, apps: ["tuprefere", "winerr"] }, "winerr")).toBe(true);
  });

  it("keeps out everyone else", () => {
    expect(canUseApp({ isAdmin: false, apps: ["tuprefere"] }, "winerr")).toBe(false);
    expect(canUseApp({ isAdmin: false, apps: [] }, "winerr")).toBe(false);
  });

  it("always lets an admin in, even with the app not opened", () => {
    // Otherwise a misconfigured catalogue would lock out the only person able
    // to fix it.
    expect(canUseApp({ isAdmin: true, apps: [] }, "winerr")).toBe(true);
  });
});
