import { describe, it, expect, vi } from "vitest";
import { askClaude, claudePickPhoto, createClaudeProvider, firstJson, type ClaudeClient } from "@/ai/claude";
import { canSearchWeb, claudeOptions, getAIProvider } from "@/ai";

// A client that answers each call with the next canned response.
function fakeClient(...responses: unknown[]) {
  const create = vi.fn();
  for (const r of responses) create.mockResolvedValueOnce(r);
  return { client: { messages: { create } } as unknown as ClaudeClient, create };
}
const reply = (text: string, extra: unknown[] = [], stop_reason = "end_turn") => ({
  stop_reason,
  content: [...extra, { type: "text", text }],
});

describe("firstJson", () => {
  it("reads the object out of prose and code fences", () => {
    expect(firstJson('Voici :\n```json\n{"a": 1}\n```')).toEqual({ a: 1 });
  });
  it("throws when there is none", () => {
    expect(() => firstJson("désolé")).toThrow();
  });
});

describe("askClaude", () => {
  it("sends no tool by default and returns the parsed JSON", async () => {
    const { client, create } = fakeClient(reply('{"from": 2026, "to": 2032}'));
    const answer = await askClaude({ apiKey: "k", client }, "q");
    expect(answer).toEqual({ json: { from: 2026, to: 2032 }, urls: [] });
    const body = create.mock.calls[0][0];
    expect(body.model).toBe("claude-opus-5-6");
    expect(body.tools).toBeUndefined();
  });

  it("with search, declares web search and collects the result URLs once each", async () => {
    const results = {
      type: "web_search_tool_result",
      content: [
        { type: "web_search_result", url: "https://a.example/vin" },
        { type: "web_search_result", url: "https://a.example/vin" },
        { type: "web_search_result", url: "https://b.example/vin" },
      ],
    };
    const failed = { type: "web_search_tool_result", content: { type: "web_search_tool_result_error", error_code: "unavailable" } };
    const { client, create } = fakeClient(reply('{"estimate": 42}', [results, failed]));
    const answer = await askClaude({ apiKey: "k", client }, "q", { search: true });
    expect(create.mock.calls[0][0].tools).toEqual([{ type: "web_search_20260209", name: "web_search", max_uses: 3 }]);
    expect(answer?.urls).toEqual(["https://a.example/vin", "https://b.example/vin"]);
  });

  it("resumes a paused turn by sending the assistant content back", async () => {
    const paused = reply("", [{ type: "server_tool_use", id: "s1", name: "web_search", input: {} }], "pause_turn");
    const { client, create } = fakeClient(paused, reply('{"ok": true}'));
    const answer = await askClaude({ apiKey: "k", client }, "q", { search: true });
    expect(answer?.json).toEqual({ ok: true });
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[1][0].messages[1].role).toBe("assistant");
  });

  it("returns null on a refusal", async () => {
    const { client } = fakeClient(reply("", [], "refusal"));
    expect(await askClaude({ apiKey: "k", client }, "q")).toBeNull();
  });
});

describe("createClaudeProvider", () => {
  it("identifies a label from a base64 image", async () => {
    const { client, create } = fakeClient(reply('{"producer":"Domaine X","cuvee":null,"vintage":"2019","region":"Bandol","country":"France","color":"Rouge","grapes":["Mourvèdre","Grenache"],"confidence":0.9}'));
    const got = await createClaudeProvider({ apiKey: "k", client }).identifyLabel("QUJD", "image/jpeg");
    expect(got).toMatchObject({ producer: "Domaine X", vintage: 2019, color: "rouge", grapes: "Mourvèdre, Grenache" });
    const [image] = create.mock.calls[0][0].messages[0].content;
    expect(image).toEqual({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: "QUJD" } });
  });

  it("gives no drink window when the answer has no years", async () => {
    const { client } = fakeClient(reply('{"from": null, "to": null, "confidence": 0.2}'));
    expect(await createClaudeProvider({ apiKey: "k", client }).estimateDrinkWindow({
      producer: "X", cuvee: null, vintage: 2020, region: null, color: null, grapes: null,
    })).toBeNull();
  });
});

describe("claudePickPhoto", () => {
  const wine = { producer: "Domaine X", cuvee: "Y", vintage: 2020 };
  const two = [{ base64: "QQ==", mime: "image/jpeg" }, { base64: "Qg==", mime: "image/png" }];
  it("returns the index Claude picked, after sending every picture", async () => {
    const { client, create } = fakeClient(reply('{"index": 1}'));
    expect(await claudePickPhoto(wine, two, { apiKey: "k", client })).toBe(1);
    const content = create.mock.calls[0][0].messages[0].content as { type: string }[];
    expect(content.filter((b) => b.type === "image")).toHaveLength(2);
  });
  it("asks for the wine's colour", async () => {
    const { client, create } = fakeClient(reply('{"index": 0}'));
    await claudePickPhoto({ ...wine, color: "rouge" }, two, { apiKey: "k", client });
    expect(JSON.stringify(create.mock.calls[0][0].messages[0].content)).toContain("Domaine X Y 2020 (vin rouge)");
  });
  it("returns null when Claude finds none, or answers out of range", async () => {
    for (const text of ['{"index": null}', '{"index": 7}', '{"index": "1"}']) {
      const { client } = fakeClient(reply(text));
      expect(await claudePickPhoto(wine, two, { apiKey: "k", client })).toBeNull();
    }
  });
});

describe("provider choice", () => {
  it("uses Claude only when it is the chosen provider and has its key", () => {
    expect(claudeOptions({ provider: "claude", anthropicApiKey: "k" })).toEqual({ apiKey: "k" });
    expect(claudeOptions({ provider: "mistral", anthropicApiKey: "k", mistralApiKey: "m" })).toBeNull();
    expect(getAIProvider({ provider: "claude", anthropicApiKey: null, mistralApiKey: "m" })).toBeNull();
    expect(getAIProvider({ provider: "claude", anthropicApiKey: "k" })).not.toBeNull();
  });
  it("lets Claude search the web without a Tavily key", () => {
    expect(canSearchWeb({ provider: "claude", anthropicApiKey: "k" })).toBe(true);
    expect(canSearchWeb({ provider: "mistral", mistralApiKey: "m" })).toBe(false);
    expect(canSearchWeb({ provider: "mistral", mistralApiKey: "m", tavilyApiKey: "t" })).toBe(true);
    expect(canSearchWeb(null)).toBe(false);
  });
});
