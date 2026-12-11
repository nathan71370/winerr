import { currentSession } from "oidc-app-auth/next";
import { getWineImage } from "@/images/store";
import { oidc } from "@/auth/oidc";
import { noAuth } from "@/auth/mode";

// Always answered per request: it depends on who is asking.
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ wineId: string }> }) {
  // The proxy already answers 401 without a session; checked again here so the
  // route never depends on the matcher. A plain 401: redirects make no sense for an <img>.
  const check = noAuth() ? { status: "ok" } : await currentSession(oidc()).catch(() => null);
  if (check?.status !== "ok") return new Response(null, { status: 401 });
  const { wineId } = await ctx.params;
  const img = await getWineImage(wineId).catch(() => null);
  if (!img) return new Response(null, { status: 404 });
  return new Response(Buffer.from(img.data, "base64"), {
    headers: { "content-type": img.mime, "cache-control": "private, max-age=604800, immutable" },
  });
}
