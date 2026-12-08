import { NextResponse, type NextRequest } from "next/server";
// From the PACKAGE, not `@/auth/session`: that module imports `next/headers`,
// which a proxy may not.
import { SESSION_COOKIE, loginUrl } from "limperiam-auth-client";

/**
 * Convenience, not authorization: without a session cookie, go straight to
 * limperiam-auth's sign-in, coming back to the page asked for. The real check
 * — valid token, app open to the person's groups — is `auth()` in every page
 * and action.
 *
 * The return address comes from the `Host` header, never from the request
 * URL, which is `0.0.0.0:3000` inside the container.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.get(SESSION_COOKIE)?.value) return NextResponse.next();
  const host = request.headers.get("host") ?? "winerr.limperiam.com";
  const back = `https://${host}${request.nextUrl.pathname}${request.nextUrl.search}`;
  return NextResponse.redirect(loginUrl(back));
}

export const config = {
  // Every page, except where one lands when getting a session is impossible
  // (`/auth-error`, `/forbidden`), `/login` itself, and `api/` — whose routes
  // answer 401 in JSON rather than being redirected to an HTML page. Anchored
  // literals (`(?:/|$)`) so a future `/loginfo` isn't excluded by accident.
  // Fichiers de la PWA (manifest, service worker, icônes, page hors-ligne) :
  // lisibles sans session. Le navigateur peut les récupérer sans cookies, une
  // redirection vers le login ferait échouer l'installation. Rien de sensible.
  matcher: ["/((?!(?:login|auth-error|forbidden|api|mcp)(?:/|$)|_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline.html|icons/).*)"],
};
