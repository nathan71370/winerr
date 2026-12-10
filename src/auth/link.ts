/**
 * Which local `users` row a person signing in through the provider gets.
 *
 * The table and its uuids predate OpenID Connect: every bottle, cave, review
 * and encrypted AI setting points at them. A row is found by the provider's
 * subject once linked; the very first time, by email, so that existing
 * cellars keep their owner. Only run this against a provider whose email
 * addresses you trust: an address is what hands a cellar over.
 */
export type LinkDecision =
  | { kind: "use"; id: string }
  /** Same email, not linked yet: this sign-in claims the row. */
  | { kind: "link"; id: string }
  | { kind: "create" }
  /** The email belongs to a row already linked to someone else at the provider. */
  | { kind: "conflict" }
  /** Nobody known under this subject, and no email to look for or to store. */
  | { kind: "no-email" };

export function decideLink(
  bySubject: { id: string } | undefined,
  byEmail: { id: string; oidcSubject: string | null } | undefined,
  email: string | undefined,
): LinkDecision {
  if (bySubject) return { kind: "use", id: bySubject.id };
  if (!email) return { kind: "no-email" };
  if (!byEmail) return { kind: "create" };
  return byEmail.oidcSubject === null ? { kind: "link", id: byEmail.id } : { kind: "conflict" };
}

/** One key per person per provider: the same `sub` at another issuer is someone else. */
export const subjectKey = (issuer: string, sub: string): string => `${issuer}#${sub}`;
