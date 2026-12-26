import { describe, it, expect, vi } from "vitest";
import { formatScore, httpUrl, otherVintage, parseExpertAnswer, parseManualRating, parseVintage, saneScore, searchedSource, textShowsScore } from "@/expert/rating";
import { lookupExpertRating, searchExpertRating } from "@/expert/lookup";
import { needsExpertSearch, searchDate } from "@/expert/staleness";
import type { ClaudeClient } from "@/ai/claude";
import type { AIConfig } from "@/ai/types";

describe("parseExpertAnswer", () => {
  it("reads loose model output", () => {
    expect(parseExpertAnswer({ score: "16,5/20", scale: "20", critic: " La RVF " })).toEqual({ score: 16.5, scale: 20, critic: "La RVF" });
    expect(parseExpertAnswer({ score: 92, scale: 100, critic: "Wine Spectator" })).toEqual({ score: 92, scale: 100, critic: "Wine Spectator" });
  });
  it("refuses a missing field, an unknown scale or an absurd score", () => {
    expect(parseExpertAnswer({ score: null, scale: null, critic: null })).toBeNull();
    expect(parseExpertAnswer({ score: 92, scale: 100, critic: "" })).toBeNull();
    expect(parseExpertAnswer({ score: 4.2, scale: 5, critic: "Vivino" })).toBeNull();
    expect(parseExpertAnswer({ score: 18, scale: 100, critic: "Parker" })).toBeNull();
    expect(parseExpertAnswer({ score: 92, scale: 20, critic: "Parker" })).toBeNull();
    expect(parseExpertAnswer("92")).toBeNull();
  });
});

describe("saneScore", () => {
  it("keeps the ranges critics really use", () => {
    expect(saneScore(50, 100)).toBe(true);
    expect(saneScore(100.5, 100)).toBe(false);
    expect(saneScore(20, 20)).toBe(true);
    expect(saneScore(4, 20)).toBe(false);
    expect(saneScore(8, 10)).toBe(false);
  });
});

describe("textShowsScore", () => {
  it("finds the score as its own number", () => {
    expect(textShowsScore("Noté 92/100 par Wine Spectator", 92)).toBe(true);
    expect(textShowsScore("RVF : 16,5/20", 16.5)).toBe(true);
    expect(textShowsScore("RVF: 16.5/20.", 16.5)).toBe(true);
    expect(textShowsScore("92.", 92)).toBe(true);
  });
  it("is not fooled by a year, a price or another score", () => {
    expect(textShowsScore("Millésime 1992, 19,20 €", 92)).toBe(false);
    expect(textShowsScore("92,5/100", 92)).toBe(false);
    expect(textShowsScore("16/20", 16.5)).toBe(false);
    expect(textShowsScore("aucune note", 90)).toBe(false);
  });
});

describe("searchedSource", () => {
  const searched = ["https://www.vinatis.com/1234-vin", "https://www.winespectator.com/wine/x/"];
  it("keeps a page the search returned", () => {
    expect(searchedSource("https://www.winespectator.com/wine/x", searched)).toBe("https://www.winespectator.com/wine/x/");
  });
  it("falls back on a searched page of the same site", () => {
    expect(searchedSource("https://vinatis.com/autre-page", searched)).toBe("https://www.vinatis.com/1234-vin");
  });
  it("refuses a source the search never saw, or no source", () => {
    expect(searchedSource("https://invented.example/note", searched)).toBeNull();
    expect(searchedSource(null, searched)).toBeNull();
    expect(searchedSource("javascript:alert(1)", searched)).toBeNull();
  });
});

describe("parseManualRating", () => {
  it("accepts a rating with or without a link", () => {
    expect(parseManualRating({ score: "93", scale: "100", critic: "James Suckling", url: "" }))
      .toEqual({ score: 93, scale: 100, critic: "James Suckling", sourceUrl: null, vintage: null });
    expect(parseManualRating({ score: "17", scale: "20", critic: "Jancis Robinson", url: "https://www.jancisrobinson.com/x" })?.sourceUrl)
      .toBe("https://www.jancisrobinson.com/x");
  });
  it("refuses a bad link or a bad score", () => {
    expect(parseManualRating({ score: "93", scale: "100", critic: "X", url: "javascript:alert(1)" })).toBeNull();
    expect(parseManualRating({ score: "930", scale: "100", critic: "X", url: "" })).toBeNull();
    expect(parseManualRating({ score: "93", scale: "100", critic: " ", url: "" })).toBeNull();
  });
});

describe("httpUrl / formatScore", () => {
  it("keeps http(s) only", () => {
    expect(httpUrl("ftp://x.example")).toBeNull();
    expect(httpUrl("https://x.example/a")).toBe("https://x.example/a");
  });
  it("writes the score in the reader's locale", () => {
    expect(formatScore(16.5, 20, "fr-FR")).toBe("16,5/20");
    expect(formatScore(92, 100, "en-GB")).toBe("92/100");
  });
});

describe("vintage of a score", () => {
  it("reads a plausible year only", () => {
    expect(parseVintage("2019")).toBe(2019);
    expect(parseVintage(2019)).toBe(2019);
    for (const bad of ["", null, undefined, "19", 92, 3000, "2019 ou 2020"]) expect(parseVintage(bad)).toBeNull();
  });
  it("is shown only when it differs from the wine's", () => {
    expect(otherVintage(2018, 2019)).toBe(2018);
    expect(otherVintage(2019, 2019)).toBeNull();
    expect(otherVintage(null, 2019)).toBeNull();
  });
});

describe("needsExpertSearch", () => {
  const now = new Date("2026-12-26T12:00:00Z");
  const later = (days: number) => new Date(now.getTime() + days * 86_400_000);
  it("waits six months after a search, a week after a broken one", () => {
    expect(needsExpertSearch(null, now)).toBe(true);
    expect(needsExpertSearch(searchDate(now, false), later(179))).toBe(false);
    expect(needsExpertSearch(searchDate(now, false), later(181))).toBe(true);
    expect(needsExpertSearch(searchDate(now, true), later(6))).toBe(false);
    expect(needsExpertSearch(searchDate(now, true), later(8))).toBe(true);
  });
});

const wine = { producer: "Domaine des Essais", cuvee: "Les Cailloux", vintage: 2019 };

function fetchStub(tavilyBody: unknown, mistralContent: string | null): typeof fetch {
  return (async (url: RequestInfo | URL) => {
    if (String(url).includes("tavily")) return new Response(JSON.stringify(tavilyBody), { status: 200 });
    if (mistralContent === null) return new Response("oops", { status: 500 });
    return new Response(JSON.stringify({ choices: [{ message: { content: mistralContent } }] }), { status: 200 });
  }) as typeof fetch;
}

describe("lookupExpertRating with Tavily + Mistral", () => {
  const config: AIConfig = { provider: "mistral", tavilyApiKey: "t", mistralApiKey: "m" };
  const tavily = {
    results: [
      { title: "Les Cailloux 2019", url: "https://shop.example/cailloux-2019", content: "Un rouge de 2019 à 24,90 €" },
      { title: "Les Cailloux 2019 - notes", url: "https://critic.example/cailloux", content: "Wine Spectator : 92/100. Syrah dense." },
    ],
  };
  it("keeps the rating with the page that shows it", async () => {
    const found = await lookupExpertRating(wine, config, fetchStub(tavily, JSON.stringify({ score: 92, scale: 100, critic: "Wine Spectator", vintage: 2019, index: 1 })));
    expect(found).toEqual({ score: 92, scale: 100, critic: "Wine Spectator", sourceUrl: "https://critic.example/cailloux", vintage: 2019 });
  });
  it("drops a score the named extract does not show", async () => {
    expect(await lookupExpertRating(wine, config, fetchStub(tavily, JSON.stringify({ score: 95, scale: 100, critic: "Parker", vintage: 2019, index: 1 })))).toBeNull();
    expect(await lookupExpertRating(wine, config, fetchStub(tavily, JSON.stringify({ score: 92, scale: 100, critic: "Wine Spectator", vintage: 2019, index: 0 })))).toBeNull();
    expect(await lookupExpertRating(wine, config, fetchStub(tavily, JSON.stringify({ score: 92, scale: 100, critic: "Wine Spectator", vintage: 2019, index: 7 })))).toBeNull();
  });
  it("keeps another vintage's score with its year, only when the extract names that year", async () => {
    const answer = (vintage: number | null) => JSON.stringify({ score: 91, scale: 100, critic: "Decanter", vintage, index: 0 });
    const page = { results: [{ title: "Les Cailloux 2018", url: "https://critic.example/2018", content: "Decanter : 91/100" }] };
    expect((await lookupExpertRating(wine, config, fetchStub(page, answer(2018))))?.vintage).toBe(2018);
    expect(await lookupExpertRating(wine, config, fetchStub(page, answer(2016)))).toBeNull();
    expect(await lookupExpertRating(wine, config, fetchStub(page, answer(null)))).toBeNull();
  });
  it("tells a broken search from one that found nothing", async () => {
    await expect(searchExpertRating(wine, config, fetchStub(tavily, null))).rejects.toThrow();
    expect(await searchExpertRating(wine, config, fetchStub({ results: [] }, "{}"))).toBeNull();
  });
  it("returns null when nothing is found, on failure, or without keys", async () => {
    expect(await lookupExpertRating(wine, config, fetchStub(tavily, JSON.stringify({ score: null, scale: null, critic: null, index: null })))).toBeNull();
    expect(await lookupExpertRating(wine, config, fetchStub({ results: [] }, "{}"))).toBeNull();
    expect(await lookupExpertRating(wine, config, fetchStub(tavily, null))).toBeNull();
    expect(await lookupExpertRating(wine, config, fetchStub(tavily, "not json"))).toBeNull();
    expect(await lookupExpertRating(wine, { provider: "mistral", mistralApiKey: "m" }, fetchStub(tavily, "{}"))).toBeNull();
  });
});

describe("lookupExpertRating with Claude", () => {
  const searched = { type: "web_search_tool_result", content: [{ type: "web_search_result", url: "https://www.vinatis.com/cailloux-2019" }] };
  const claude = (text: string, extra: unknown[] = [searched]) => {
    const create = vi.fn().mockResolvedValue({ stop_reason: "end_turn", content: [...extra, { type: "text", text }] });
    return { client: { messages: { create } } as unknown as ClaudeClient, create };
  };
  // The lookup builds its own options from the config: the fake client goes in through the SDK mock below.
  it("keeps a rating whose source the search returned, and asks with web search", async () => {
    const { client, create } = claude('{"score": 94, "scale": 100, "critic": "Robert Parker", "vintage": 2019, "url": "https://www.vinatis.com/cailloux-2019"}');
    sdk.client = client;
    const found = await lookupExpertRating(wine, { provider: "claude", anthropicApiKey: "k" });
    expect(found).toEqual({ score: 94, scale: 100, critic: "Robert Parker", sourceUrl: "https://www.vinatis.com/cailloux-2019", vintage: 2019 });
    expect(create.mock.calls[0][0].tools[0].name).toBe("web_search");
    expect(JSON.stringify(create.mock.calls[0][0].messages)).toContain("Domaine des Essais Les Cailloux 2019");
  });
  it("drops a rating with an invented source, and an all-null answer", async () => {
    sdk.client = claude('{"score": 94, "scale": 100, "critic": "Robert Parker", "vintage": 2019, "url": "https://invented.example/x"}').client;
    expect(await lookupExpertRating(wine, { provider: "claude", anthropicApiKey: "k" })).toBeNull();
    sdk.client = claude('{"score": null, "scale": null, "critic": null, "url": null}').client;
    expect(await lookupExpertRating(wine, { provider: "claude", anthropicApiKey: "k" })).toBeNull();
    sdk.client = claude("désolé, rien").client;
    expect(await lookupExpertRating(wine, { provider: "claude", anthropicApiKey: "k" })).toBeNull();
  });
});

// The Anthropic SDK, replaced by whatever fake client the test set.
const sdk = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages: unknown;
    constructor() {
      this.messages = (sdk.client as { messages: unknown }).messages;
    }
  },
}));
