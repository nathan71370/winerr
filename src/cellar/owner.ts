import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { cellarItems } from "@/db/schema";
import { requireUserId } from "@/auth/require-user";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A wine's sheet (photo, expert rating) belongs to the shared catalogue: only
 * someone who has (or had) a bottle of it in their cellar may change it.
 * Returns that person's id, or null.
 */
export async function ownerOf(wineId: string): Promise<string | null> {
  const userId = await requireUserId();
  if (typeof wineId !== "string" || !UUID.test(wineId)) return null;
  const mine = await db.select({ id: cellarItems.id }).from(cellarItems)
    .where(and(eq(cellarItems.userId, userId), eq(cellarItems.wineId, wineId))).limit(1);
  return mine.length > 0 ? userId : null;
}
