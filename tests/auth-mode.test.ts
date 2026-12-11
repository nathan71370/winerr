import { describe, expect, it } from "vitest";
import { noAuthFrom } from "@/auth/mode";

describe("AUTH_MODE=none", () => {
  it("is off unless asked for", () => {
    expect(noAuthFrom({})).toBe(false);
    expect(noAuthFrom({ AUTH_MODE: "oidc", NODE_ENV: "production" })).toBe(false);
  });
  it("is on in development", () => {
    expect(noAuthFrom({ AUTH_MODE: "none", NODE_ENV: "development" })).toBe(true);
  });
  it("is refused in production unless ALLOW_NO_AUTH=1", () => {
    expect(() => noAuthFrom({ AUTH_MODE: "none", NODE_ENV: "production" })).toThrow(/ALLOW_NO_AUTH/);
    expect(noAuthFrom({ AUTH_MODE: "none", NODE_ENV: "production", ALLOW_NO_AUTH: "1" })).toBe(true);
  });
});
