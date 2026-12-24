// Where the drawn bottle is, scoped to a user id the CALLER has already
// authenticated (same rule as src/cellar/service.ts).
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { cellarItems, placements, storageUnits } from "@/db/schema";

export type Spot = { unit: string; compartment: string; quantity: number };

/** The compartments holding these lines of the member's cellar, by rack then compartment. */
export async function spotsOf(userId: string, itemIds: string[]): Promise<Spot[]> {
  if (itemIds.length === 0) return [];
  const rows = await db
    .select({ unit: storageUnits.name, compartment: placements.compartment, quantity: placements.quantity })
    .from(placements)
    .innerJoin(cellarItems, eq(placements.cellarItemId, cellarItems.id))
    .innerJoin(storageUnits, eq(placements.unitId, storageUnits.id))
    .where(and(eq(cellarItems.userId, userId), eq(storageUnits.userId, userId), inArray(placements.cellarItemId, itemIds)))
    .orderBy(asc(storageUnits.name), asc(placements.compartment));
  // Two lines of one wine in the same compartment read as one spot.
  const merged = new Map<string, Spot>();
  for (const r of rows) {
    const key = `${r.unit}\u0000${r.compartment}`;
    const seen = merged.get(key);
    if (seen) seen.quantity += r.quantity;
    else merged.set(key, { ...r });
  }
  return [...merged.values()];
}
