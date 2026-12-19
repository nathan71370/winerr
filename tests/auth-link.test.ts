import { afterEach, describe, it, expect, vi } from "vitest";
import { decideLink, subjectKey } from "@/auth/link";
import { accountHref, isPublicPath } from "@/auth/oidc";

describe("decideLink", () => {
  it("uses the row already linked to the subject, whatever the email says now", () => {
    expect(decideLink({ id: "a" }, { id: "b", oidcSubject: null }, "x@example.com")).toEqual({ kind: "use", id: "a" });
    expect(decideLink({ id: "a" }, undefined, undefined)).toEqual({ kind: "use", id: "a" });
  });

  it("links an existing, never-linked row by email on the first sign-in", () => {
    expect(decideLink(undefined, { id: "b", oidcSubject: null }, "x@example.com")).toEqual({ kind: "link", id: "b" });
  });

  it("never hands over a row that belongs to another subject", () => {
    expect(decideLink(undefined, { id: "b", oidcSubject: "https://id.example#7" }, "x@example.com")).toEqual({ kind: "conflict" });
  });

  it("creates a row for a newcomer, and refuses one without an email", () => {
    expect(decideLink(undefined, undefined, "new@example.com")).toEqual({ kind: "create" });
    expect(decideLink(undefined, undefined, undefined)).toEqual({ kind: "no-email" });
  });
});

describe("subjectKey", () => {
  it("separates the same sub at two providers", () => {
    expect(subjectKey("https://a.example", "7")).not.toBe(subjectKey("https://b.example", "7"));
  });
});

describe("isPublicPath", () => {
  it("opens only the PWA files, /mcp, /login and the sign-in error page", () => {
    for (const p of ["/auth-error", "/login", "/mcp", "/sw.js", "/manifest.webmanifest", "/offline.html", "/icons/icon-512.png"]) expect(isPublicPath(p)).toBe(true);
    for (const p of ["/", "/cellar", "/api/wine-image/1", "/mcp/x", "/login/x", "/auth-errors", "/settings"]) expect(isPublicPath(p)).toBe(false);
  });
});

describe("accountHref", () => {
  afterEach(() => vi.unstubAllEnvs());

  const signIn = () => {
    vi.stubEnv("APP_URL", "https://wine.example.com");
    vi.stubEnv("OIDC_ISSUER", "https://id.example.com");
    vi.stubEnv("OIDC_CLIENT_ID", "winerr");
    vi.stubEnv("OIDC_CLIENT_SECRET", "a-secret-only-for-this-test");
  };

  it("goes through the package's own route and comes back to the page given", () => {
    signIn();
    expect(accountHref("/settings")).toBe("/auth/account?next=%2Fsettings");
  });

  it("is absent without sign-in: there is no provider to send people to", () => {
    signIn();
    vi.stubEnv("AUTH_MODE", "none");
    vi.stubEnv("NODE_ENV", "development");
    expect(accountHref("/settings")).toBeNull();
  });
});
