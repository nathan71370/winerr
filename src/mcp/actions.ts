"use server";

import { revalidatePath } from "next/cache";
import { requireUserId } from "@/auth/require-user";
import { createToken, revokeToken } from "@/mcp/tokens";

/** Creates or replaces the signed-in user's MCP token. The clear token is returned once, here. */
export async function createMcpTokenAction(): Promise<{ token: string }> {
  const userId = await requireUserId();
  const token = await createToken(userId);
  revalidatePath("/settings");
  return { token };
}

export async function revokeMcpTokenAction(): Promise<void> {
  const userId = await requireUserId();
  await revokeToken(userId);
  revalidatePath("/settings");
}
