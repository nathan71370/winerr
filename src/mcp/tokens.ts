// MCP tokens: one per user, created from /settings. Only the SHA-256 is kept,
// so a database leak gives nobody a usable token. A token opens /mcp only,
// and only its owner's cellar.
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { mcpTokens } from "@/db/schema";
import { hashToken, newToken } from "@/mcp/token-format";

export { bearerToken } from "@/mcp/token-format";

export async function tokenState(userId: string): Promise<{ exists: boolean; createdAt: Date | null; lastUsedAt: Date | null }> {
  const row = (await db.select().from(mcpTokens).where(eq(mcpTokens.userId, userId)).limit(1))[0];
  return { exists: !!row, createdAt: row?.createdAt ?? null, lastUsedAt: row?.lastUsedAt ?? null };
}

/** Creates (or replaces) the user's token and returns it in clear — the only time it is readable. */
export async function createToken(userId: string): Promise<string> {
  const token = newToken();
  const values = { hash: hashToken(token), createdAt: new Date(), lastUsedAt: null };
  await db.insert(mcpTokens).values({ userId, ...values }).onConflictDoUpdate({ target: mcpTokens.userId, set: values });
  return token;
}

export async function revokeToken(userId: string): Promise<void> {
  await db.delete(mcpTokens).where(eq(mcpTokens.userId, userId));
}

/** The user a token belongs to, or null. Stamps `lastUsedAt`. */
export async function userOfToken(token: string | null): Promise<string | null> {
  if (!token) return null;
  const [row] = await db.update(mcpTokens).set({ lastUsedAt: new Date() })
    .where(eq(mcpTokens.hash, hashToken(token))).returning({ userId: mcpTokens.userId });
  return row?.userId ?? null;
}
