type FetchFn = typeof fetch;

// Some shops answer 403 to a client that names no browser.
export const FETCH_HEADERS = { "user-agent": "Mozilla/5.0 (compatible; Winerr/1.0)" };

/** https, a public-looking host name: never an IP literal, localhost or an internal name. */
export function isPublicHttps(raw: string): boolean {
  try {
    const u = new URL(raw);
    const h = u.hostname.toLowerCase();
    if (u.protocol !== "https:" || !h.includes(".") || h.includes(":")) return false;
    if (/^[0-9.]+$/.test(h)) return false;
    return !/(^|\.)(localhost|local|internal|lan|home|arpa|test)$/.test(h);
  } catch {
    return false;
  }
}

/** The `pages` list of a model answer, kept to usable URLs. */
export function pageList(json: unknown): string[] {
  const pages = (json as { pages?: unknown } | null)?.pages;
  return Array.isArray(pages) ? pages.filter((p): p is string => typeof p === "string" && isPublicHttps(p)) : [];
}

// Fetch a page and extract its og:image (or twitter:image) as an absolute https
// URL. SSRF-hardened: https-only, no redirects, 6s timeout, capped read. Returns
// null on any failure (best-effort).
export async function fetchOgImage(pageUrl: string, fetchFn: FetchFn = fetch): Promise<string | null> {
  try {
    if (!isPublicHttps(pageUrl)) return null;
    const res = await fetchFn(pageUrl, {
      redirect: "error",
      signal: AbortSignal.timeout(6_000),
      headers: { accept: "text/html", ...FETCH_HEADERS },
    });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 500_000);
    const m =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
      html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
    if (!m) return null;
    const abs = new URL(m[1], pageUrl);
    return isPublicHttps(abs.toString()) ? abs.toString() : null;
  } catch {
    return null;
  }
}

// First og:image found across the given page URLs.
export async function firstOgImage(urls: string[], fetchFn: FetchFn = fetch): Promise<string | null> {
  for (const url of urls) {
    const img = await fetchOgImage(url, fetchFn);
    if (img) return img;
  }
  return null;
}
