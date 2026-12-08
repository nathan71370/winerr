import { eq } from "drizzle-orm";
import { db } from "@/db";
import { userSettings } from "@/db/schema";
import { decryptSecret } from "@/lib/crypto";
import type { AIConfig } from "@/ai/types";

const providerOf = (v: string | null | undefined): AIConfig["provider"] =>
  v === "claude" || v === "gemini" ? v : "mistral";

// The user's decrypted AI config, or null when nothing usable is configured.
// A decryption failure (e.g. AUTH_SECRET changed) degrades to "not configured".
export async function getUserAIConfig(userId: string): Promise<AIConfig | null> {
  const row = (await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1))[0];
  if (!row) return null;
  const config: AIConfig = {
    provider: providerOf(row.aiProvider),
    anthropicApiKey: row.anthropicApiKey ? decryptSecret(row.anthropicApiKey) : null,
    mistralApiKey: row.mistralApiKey ? decryptSecret(row.mistralApiKey) : null,
    geminiApiKey: row.geminiApiKey ? decryptSecret(row.geminiApiKey) : null,
    tavilyApiKey: row.tavilyApiKey ? decryptSecret(row.tavilyApiKey) : null,
  };
  return config.anthropicApiKey || config.mistralApiKey || config.geminiApiKey || config.tavilyApiKey ? config : null;
}

// Which keys are configured (booleans only — never echoes values). For the form.
export async function getSettingsState(userId: string) {
  const row = (await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1))[0];
  return {
    provider: providerOf(row?.aiProvider),
    hasAnthropic: !!row?.anthropicApiKey,
    hasMistral: !!row?.mistralApiKey,
    hasGemini: !!row?.geminiApiKey,
    hasTavily: !!row?.tavilyApiKey,
  };
}
