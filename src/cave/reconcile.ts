// NOT a "use server" module on purpose: every export of one becomes a public
// endpoint, and this function trusts the userId it is given.
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { placements, cellarItems } from "@/db/schema";
import { reconcilePlacements } from "@/cave/placement";
import { listPlacementsForItem } from "@/cave/queries";

// Restore the invariant Σ placements ≤ item.quantity after the item quantity
// changes (drink, edit-down). Trims the most recent placements; deletes any
// reduced to zero. Call AFTER the cellar_items quantity has been written.
export async function reconcileItemPlacements(userId: string, cellarItemId: string): Promise<void> {
  const item = (await db
    .select({ quantity: cellarItems.quantity })
    .from(cellarItems)
    .where(and(eq(cellarItems.id, cellarItemId), eq(cellarItems.userId, userId)))
    .limit(1))[0];
  if (!item) return;
  const current = await listPlacementsForItem(userId, cellarItemId);
  const reconciled = reconcilePlacements(current, item.quantity);
  for (let i = 0; i < reconciled.length; i++) {
    const before = current[i];
    const after = reconciled[i];
    if (after.quantity === before.quantity) continue;
    if (after.quantity <= 0) {
      await db.delete(placements).where(eq(placements.id, before.id));
    } else {
      await db.update(placements).set({ quantity: after.quantity }).where(eq(placements.id, before.id));
    }
  }
}
