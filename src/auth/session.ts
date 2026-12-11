import { cache } from "react";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { currentSession } from "oidc-app-auth/next";
import { db } from "@/db";
import { users } from "@/db/schema";
import { oidc } from "@/auth/oidc";
import { decideLink, subjectKey } from "@/auth/link";
import { LOCAL_PERSON, noAuth } from "@/auth/mode";

export type Session = { user: { id: string; email: string; name: string } };

/** The person cannot be given a local account (see `decideLink`). */
export class AccountLinkError extends Error {}

/**
 * Finds (or creates) the local `users` row of someone authenticated by the
 * provider: by subject once linked, by email (case-insensitive) the first
 * time — see `src/auth/link.ts` for why.
 *
 * The provider's display name is the source of truth, copied into
 * `users.name` whenever it changed. `password_hash` is simply no longer used.
 */
export async function resolveLocalUser(subject: string, email: string | undefined, name: string): Promise<Session["user"]> {
  const columns = { id: users.id, email: users.email, name: users.name, oidcSubject: users.oidcSubject };
  const bySubject = async () => (await db.select(columns).from(users).where(eq(users.oidcSubject, subject)).limit(1))[0];
  const byEmail = async () =>
    email === undefined
      ? undefined
      : (await db.select(columns).from(users).where(sql`lower(${users.email}) = lower(${email})`).orderBy(users.createdAt).limit(1))[0];

  let row = await bySubject();
  if (!row) {
    const decision = decideLink(undefined, await byEmail(), email);
    if (decision.kind === "no-email") throw new AccountLinkError("the provider sent no email address (is the `email` scope granted?)");
    if (decision.kind === "conflict") throw new AccountLinkError("this email address belongs to an account linked to another identity");
    if (decision.kind === "link") {
      // `IS NULL` again in the statement: two first sign-ins must not both claim the row.
      await db.update(users).set({ oidcSubject: subject }).where(sql`${users.id} = ${decision.id} and ${users.oidcSubject} is null`);
    } else if (decision.kind === "create") {
      // `onConflictDoNothing`: two first requests from the same person would
      // both try to insert; whoever wins, we read the row back.
      await db.insert(users).values({ email: email!, name, oidcSubject: subject }).onConflictDoNothing();
    }
    row = await bySubject();
    if (!row) throw new AccountLinkError("could not create or link the local account");
  }

  if (row.name !== name) {
    await db.update(users).set({ name }).where(eq(users.id, row.id));
  }

  return { id: row.id, email: row.email, name };
}

/**
 * Same `{ user: { id } }` shape as ever, `null` when nobody is signed in — so
 * every page and action keeps its `if (!session?.user?.id) …` untouched.
 *
 * Two cases do NOT return `null`, because `null` makes callers redirect to
 * `/login`, which would only send them straight back:
 * - the provider cannot be reached to renew the session → `/auth-error`;
 * - the person cannot be given a local account → `/auth-error` too.
 *
 * Deduplicated per request with React `cache`. The session itself was checked
 * (and renewed if needed) by the proxy for this very request.
 */
export const auth = cache(async (): Promise<Session | null> => {
  if (noAuth()) return { user: await resolveLocalUser(LOCAL_PERSON.subject, LOCAL_PERSON.email, LOCAL_PERSON.name) };
  const config = oidc().config;
  const check = await currentSession(oidc());
  if (check.status === "unavailable") redirect("/auth-error");
  if (check.status !== "ok") return null;
  try {
    return { user: await resolveLocalUser(subjectKey(config.issuer, check.user.sub), check.user.email, check.user.name) };
  } catch (err) {
    if (!(err instanceof AccountLinkError)) throw err;
    console.error("[winerr] sign-in refused:", err.message);
    redirect("/auth-error");
  }
});
