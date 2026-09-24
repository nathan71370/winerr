import { NextResponse, type NextRequest } from "next/server";
import { loginUrl } from "limperiam-auth-client";

/**
 * `/login` now hands over to limperiam-auth. Kept as a route so every
 * existing `redirect("/login")` in pages and actions still works unchanged.
 *
 * The return address is built from the `Host` header, never from
 * `request.url`: inside the container the standalone server listens on
 * `0.0.0.0:3000`, and an address derived from the request URL can point there
 * instead of the public domain — limperiam-auth would refuse it and drop the
 * person on the dashboard. Always https: Traefik terminates TLS and the
 * session cookie is `Secure`.
 */
export function GET(request: NextRequest) {
  const host = request.headers.get("host") ?? "winerr.limperiam.com";
  const next = request.nextUrl.searchParams.get("next") ?? "/";
  // Local paths only: `//evil.example` is protocol-relative and would leave the site.
  const path = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  return NextResponse.redirect(loginUrl(`https://${host}${path}`));
}
