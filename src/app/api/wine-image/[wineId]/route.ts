import { cookies } from "next/headers";
import { fetchSession, SESSION_COOKIE } from "limperiam-auth-client";
import { getWineImage } from "@/images/store";
import { appSlug, canUseApp } from "@/auth/access";

const PLACEHOLDER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

export async function GET(_req: Request, ctx: { params: Promise<{ wineId: string }> }) {
  // `api/` is outside the proxy's sign-in redirect, so the check is here: a
  // plain 401 rather than `auth()`, whose redirects make no sense for an <img>.
  const payload = await fetchSession((await cookies()).get(SESSION_COOKIE)?.value).catch(() => null);
  if (!payload || !canUseApp(payload, appSlug())) return new Response(null, { status: 401 });
  const { wineId } = await ctx.params;
  const img = await getWineImage(wineId).catch(() => null);
  if (!img) {
    return new Response(PLACEHOLDER, {
      headers: { "content-type": "image/png", "cache-control": "no-store" },
    });
  }
  return new Response(Buffer.from(img.data, "base64"), {
    headers: { "content-type": img.mime, "cache-control": "private, max-age=300" },
  });
}
