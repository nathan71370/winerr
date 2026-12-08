type FetchFn = typeof fetch;
export type TavilyResult = { title: string; url: string; content: string };

export function createTavilySearch(opts: { apiKey: string; fetchFn?: FetchFn }) {
  const doFetch = opts.fetchFn ?? fetch;
  return async function search(query: string, maxResults = 5): Promise<TavilyResult[]> {
    const res = await doFetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        api_key: opts.apiKey,
        query,
        max_results: maxResults,
        search_depth: "basic",
      }),
    });
    if (!res.ok) throw new Error(`Tavily error ${res.status}`);
    const json = (await res.json()) as { results?: { title?: string; url?: string; content?: string }[] };
    return (json.results ?? []).map((r) => ({
      title: r.title ?? "",
      url: r.url ?? "",
      content: r.content ?? "",
    }));
  };
}

/** Image search: direct image URLs for a query (the query's own images, then those of each result). */
export function createTavilyImageSearch(opts: { apiKey: string; fetchFn?: FetchFn }) {
  const doFetch = opts.fetchFn ?? fetch;
  return async function searchImages(query: string): Promise<string[]> {
    const res = await doFetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ api_key: opts.apiKey, query, max_results: 5, search_depth: "basic", include_images: true }),
    });
    if (!res.ok) throw new Error(`Tavily error ${res.status}`);
    type Image = string | { url?: string };
    const json = (await res.json()) as { images?: Image[]; results?: { images?: Image[] }[] };
    const all = [...(json.images ?? []), ...(json.results ?? []).flatMap((r) => r.images ?? [])];
    const urls = all.map((i) => (typeof i === "string" ? i : i?.url)).filter((u): u is string => typeof u === "string" && u.length > 0);
    return [...new Set(urls)];
  };
}
