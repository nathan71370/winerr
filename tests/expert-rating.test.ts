import { describe, it, expect, vi } from "vitest";
import { formatScore, httpUrl, parseExpertAnswer, parseManualRating, saneScore, searchedSource, textShowsScore } from "@/expert/rating";
import { lookupExpertRating } from "@/expert/lookup";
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
      .toEqual({ score: 93, scale: 100, critic: "James Suckling", sourceUrl: null });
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
    const found = await lookupExpertRating(wine, config, fetchStub(tavily, JSON.stringify({ score: 92, scale: 100, critic: "Wine Spectator", index: 1 })));
    expect(found).toEqual({ score: 92, scale: 100, critic: "Wine Spectator", sourceUrl: "https://critic.example/cailloux" });
  });
  it("drops a score the named extract does not show", async () => {
    expect(await lookupExpertRating(wine, config, fetchStub(tavily, JSON.stringify({ score: 95, scale: 100, critic: "Parker", index: 1 })))).toBeNull();
    expect(await lookupExpertRating(wine, config, fetchStub(tavily, JSON.stringify({ score: 92, scale: 100, critic: "Wine Spectator", index: 0 })))).toBeNull();
    expect(await lookupExpertRating(wine, config, fetchStub(tavily, JSON.stringify({ score: 92, scale: 100, critic: "Wine Spectator", index: 7 })))).toBeNull();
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
    const { client, create } = claude('{"score": 94, "scale": 100, "critic": "Robert Parker", "url": "https://www.vinatis.com/cailloux-2019"}');
    sdk.client = client;
    const found = await lookupExpertRating(wine, { provider: "claude", anthropicApiKey: "k" });
    expect(found).toEqual({ score: 94, scale: 100, critic: "Robert Parker", sourceUrl: "https://www.vinatis.com/cailloux-2019" });
    expect(create.mock.calls[0][0].tools[0].name).toBe("web_search");
    expect(JSON.stringify(create.mock.calls[0][0].messages)).toContain("Domaine des Essais Les Cailloux 2019");
  });
  it("drops a rating with an invented source, and an all-null answer", async () => {
    sdk.client = claude('{"score": 94, "scale": 100, "critic": "Robert Parker", "url": "https://invented.example/x"}').client;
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
