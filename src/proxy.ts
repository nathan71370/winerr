import { NextResponse } from "next/server";
import { oidcProxy } from "oidc-app-auth/next";
import { noAuth } from "@/auth/mode";
import { isPublicPath, oidc } from "@/auth/oidc";

let run: ((request: Request) => Promise<Response>) | undefined;

/**
 * Serves the sign-in routes (`/auth/login`, `/auth/callback`, `/auth/logout`,
 * `/auth/account`),
 * renews the session (a server component cannot write cookies) and sends
 * signed-out visitors to sign-in, coming back to the page asked for. API
 * routes get a 401 in JSON instead of a redirect.
 */
export function proxy(request: Request): Promise<Response> {
  // No sign-in: nothing to serve, renew or check.
  if (noAuth()) return Promise.resolve(NextResponse.next());
  run ??= oidcProxy(oidc(), { public: isPublicPath });
  return run(request);
}

export const config = {
  // Every path that reads the session must go through the proxy, `api/`
  // included: that is where a session is renewed. Only build output is left out.
  matcher: ["/((?!_next/static|_next/image).*)"],
};
