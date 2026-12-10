import { createOidcAuth, readConfig, type OidcAuth } from "oidc-app-auth";

let instance: OidcAuth | undefined;

/**
 * The OpenID Connect sign-in of the app. Built on first use, never at import:
 * `next build` loads every module, and the Docker builder stage has no
 * runtime environment (`readConfig` throws, naming what is missing).
 */
export function oidc(): OidcAuth {
  return (instance ??= createOidcAuth({ config: readConfig(), appName: "Winerr" }));
}

/** Paths served without a session: nothing sensitive, or their own check. */
export function isPublicPath(path: string): boolean {
  return (
    // Where one lands when sign-in itself is down (also the container healthcheck).
    path === "/auth-error" ||
    // `/login` only redirects to `/auth/login` (see its route).
    path === "/login" ||
    // An assistant has no browser session: `/mcp` checks its own bearer token.
    path === "/mcp" ||
    // PWA files: the browser may fetch them without cookies, and a redirect
    // to sign-in would make the install fail.
    path === "/manifest.webmanifest" || path === "/sw.js" || path === "/offline.html" || path === "/favicon.ico" || path.startsWith("/icons/")
  );
}
