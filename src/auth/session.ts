import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { fetchSession, AuthUnavailableError, SESSION_COOKIE } from "limperiam-auth-client";
import { db } from "@/db";
import { users } from "@/db/schema";
import { appSlug, canUseApp } from "@/auth/access";

export type Session = { user: { id: string; email: string; name: string } };

/**
 * Finds (or creates) the local `users` row of someone authenticated by
 * limperiam-auth.
 *
 * The table and its uuids are KEPT from the Auth.js days: every bottle, cave,
 * review and the encrypted per-user AI settings point at them, so renumbering
 * would hand a whole cellar to someone else. The only data both sides share is
 * the email, hence the lookup — case-insensitive, so an address once
 * registered as `Pote@…` still lands on the row the SSO reports as `pote@…`.
 *
 * The SSO pseudo is the source of truth for the display name, copied into
 * `users.name` whenever it changed. `password_hash` is simply no longer used.
 */
export async function resolveLocalUser(email: string, name: string): Promise<Session["user"]> {
  const find = async () =>
    (
      await db
        .select({ id: users.id, email: users.email, name: users.name })
        .from(users)
        .where(sql`lower(${users.email}) = lower(${email})`)
        .orderBy(users.createdAt)
        .limit(1)
    )[0];

  let row = await find();
  if (!row) {
    // `onConflictDoNothing`: two first requests from the same person would
    // both try to insert; whoever wins, we read the row back.
    await db.insert(users).values({ email, name }).onConflictDoNothing();
    row = await find();
    if (!row) throw new Error(`Could not create the local user for ${email}`);
  }

  if (row.name !== name) {
    await db.update(users).set({ name }).where(eq(users.id, row.id));
  }

  return { id: row.id, email: row.email, name };
}

/**
 * Drop-in replacement for Auth.js's `auth()`: same `{ user: { id } }` shape,
 * `null` when nobody is signed in — so every page and action keeps its
 * `if (!session?.user?.id) …` untouched.
 *
 * Two cases do NOT return `null`, because `null` makes callers redirect to
 * `/login`, and for them the sign-in page would only send them straight back:
 * - limperiam-auth unreachable → `/auth-error` (the sign-in page is served by
 *   the very service that is down);
 * - signed in, but winerr isn't open to any of their groups → `/forbidden`.
 *
 * Deduplicated per request with React `cache`. No cache across requests: the
 * token is checked every time, so a disabled account is out immediately.
 */
export const auth = cache(async (): Promise<Session | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;

  let payload;
  try {
    payload = await fetchSession(token);
  } catch (err) {
    if (err instanceof AuthUnavailableError) redirect("/auth-error");
    throw err;
  }

  if (!payload) return null;
  if (!canUseApp(payload, appSlug())) redirect("/forbidden");

  return { user: await resolveLocalUser(payload.email, payload.pseudo) };
});
