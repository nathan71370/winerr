import { describe, expect, it } from "vitest";
import { homeUrlFrom } from "@/home-url";

describe("HOME_URL", () => {
  it("is nothing unless set", () => {
    expect(homeUrlFrom({})).toBeNull();
    expect(homeUrlFrom({ HOME_URL: "  " })).toBeNull();
  });
  it("is kept when it is an http(s) address", () => {
    expect(homeUrlFrom({ HOME_URL: " https://start.example.com " })).toBe("https://start.example.com");
    expect(homeUrlFrom({ HOME_URL: "http://start.example.com/apps" })).toBe("http://start.example.com/apps");
  });
  it("is refused otherwise", () => {
    expect(() => homeUrlFrom({ HOME_URL: "javascript:alert(1)" })).toThrow(/HOME_URL/);
    expect(() => homeUrlFrom({ HOME_URL: "start.example.com" })).toThrow(/http\(s\)/);
  });
});
