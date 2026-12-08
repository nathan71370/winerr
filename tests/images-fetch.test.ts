import { describe, it, expect, vi } from "vitest";
import { downloadImage, findWinePicture, pageImages, pictures } from "@/images/fetch";
import { isPublicHttps, pageList } from "@/ai/og-image";

const image = (bytes: number, type = "image/jpeg") =>
  new Response(new Uint8Array(bytes), { status: 200, headers: { "content-type": type } });
const page = (og: string) =>
  new Response(`<html><head><meta property="og:image" content="${og}"></head></html>`, { status: 200, headers: { "content-type": "text/html" } });

describe("isPublicHttps", () => {
  it("accepts a public https host only", () => {
    expect(isPublicHttps("https://www.cave.example.fr/vin.jpg")).toBe(true);
    for (const bad of ["http://cave.example.fr/a.jpg", "https://192.168.1.10/a.jpg", "https://localhost/a.jpg",
      "https://nas.local/a.jpg", "https://[::1]/a.jpg", "https://intranet/a.jpg", "not a url"]) {
      expect(isPublicHttps(bad)).toBe(false);
    }
  });
});

describe("pageList", () => {
  it("keeps the usable page URLs of a model answer", () => {
    expect(pageList({ pages: ["https://a.example.com/x", 3, "http://b.example.com", null] })).toEqual(["https://a.example.com/x"]);
    expect(pageList({ pages: "https://a.example.com" })).toEqual([]);
    expect(pageList(null)).toEqual([]);
  });
});

describe("downloadImage", () => {
  it("returns the picture as base64 with its type", async () => {
    const got = await downloadImage("https://img.example.com/b.jpg", vi.fn(async () => image(5000, "image/jpeg; charset=binary")) as unknown as typeof fetch);
    expect(got?.mime).toBe("image/jpeg");
    expect(Buffer.from(got!.base64, "base64").length).toBe(5000);
  });
  it("refuses icons, non-images, SVG, oversize files and private hosts", async () => {
    const dl = (r: Response, url = "https://img.example.com/b") => downloadImage(url, vi.fn(async () => r) as unknown as typeof fetch);
    expect(await dl(image(200))).toBeNull();
    expect(await dl(image(5000, "text/html"))).toBeNull();
    expect(await dl(image(5000, "image/svg+xml"))).toBeNull();
    expect(await dl(image(3_000_001))).toBeNull();
    const fetchFn = vi.fn(async () => image(5000));
    expect(await downloadImage("https://10.0.0.1/b.jpg", fetchFn as unknown as typeof fetch)).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe("pictures", () => {
  it("keeps the first real pictures, skipping dead links and duplicates", async () => {
    const fetchFn = vi.fn(async (url: string | URL | Request) =>
      String(url).includes("dead") ? new Response("no", { status: 404 }) : image(6000, "image/webp"));
    const got = await pictures(["https://a.example.com/dead.jpg", "https://a.example.com/1.webp", "https://a.example.com/1.webp",
      "https://a.example.com/2.webp", "https://a.example.com/3.webp"], 2, fetchFn as unknown as typeof fetch);
    expect(got).toHaveLength(2);
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });
});

describe("pageImages", () => {
  it("returns the og:image of the pages that have one", async () => {
    const fetchFn = vi.fn(async (url: string | URL | Request) =>
      String(url) === "https://shop2.example.com/vin" ? page("/media/bottle.png") : new Response("blocked", { status: 403 }));
    expect(await pageImages(["https://shop1.example.com/vin", "https://shop2.example.com/vin"], fetchFn as unknown as typeof fetch))
      .toEqual(["https://shop2.example.com/media/bottle.png"]);
  });
});

describe("findWinePicture", () => {
  const wine = { producer: "Château Batailley", cuvee: "Lions de Batailley", vintage: 2018 };
  it("without Claude, takes the first picture Tavily's image search gives", async () => {
    const fetchFn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url) === "https://api.tavily.com/search") {
        expect(JSON.parse(String(init?.body)).include_images).toBe(true);
        return Response.json({ images: ["https://cdn.example.com/a.jpg"], results: [{ images: [{ url: "https://cdn.example.com/b.jpg" }] }] });
      }
      return image(7000);
    });
    const got = await findWinePicture(wine, { provider: "mistral", mistralApiKey: "m", tavilyApiKey: "t" }, fetchFn as unknown as typeof fetch);
    expect(got?.mime).toBe("image/jpeg");
  });
  it("returns null when the search gives nothing", async () => {
    const fetchFn = vi.fn(async () => Response.json({ images: [], results: [] }));
    expect(await findWinePicture(wine, { provider: "mistral", mistralApiKey: "m", tavilyApiKey: "t" }, fetchFn as unknown as typeof fetch)).toBeNull();
  });
});
