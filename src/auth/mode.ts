/**
 * `AUTH_MODE=none` runs the app with no sign-in at all: everyone is the same
 * local person. Meant for a look on your own machine. In production it is
 * refused unless `ALLOW_NO_AUTH=1` says it is on purpose, because anyone who
 * can reach the address then owns the cellar.
 */
export function noAuthFrom(env: Record<string, string | undefined>): boolean {
  if (env.AUTH_MODE?.trim() !== "none") return false;
  if (env.NODE_ENV === "production" && env.ALLOW_NO_AUTH !== "1") {
    throw new Error("AUTH_MODE=none is refused in production: set ALLOW_NO_AUTH=1 only if nobody else can reach this address");
  }
  return true;
}

export const noAuth = (): boolean => noAuthFrom(process.env);

/** The one person of the no-sign-in mode. */
export const LOCAL_PERSON = { subject: "local#owner", email: "owner@localhost", name: "Owner" };
