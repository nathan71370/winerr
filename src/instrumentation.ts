// Runs once when the server process starts. We use it to apply database
// migrations on boot so a fresh deployment is self-contained.
// The dynamic import lives INSIDE the `=== "nodejs"` check so Next only bundles
// the Node-only migration code (postgres driver) for the Node runtime, never edge.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Fail fast at BOOT (never at build — the Docker builder stage has no
    // runtime env) when required configuration is missing.
    //
    // AUTH_SECRET does not sign sessions: it is the key the per-user AI
    // settings are encrypted with (`src/lib/crypto.ts`). Keep the SAME value
    // across deployments, or every stored key becomes undecryptable.
    if (!process.env.AUTH_SECRET) throw new Error("AUTH_SECRET is not set");
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
    // Throws, naming what is missing (OIDC_ISSUER, OIDC_CLIENT_ID,
    // OIDC_CLIENT_SECRET, APP_URL), rather than at the first visit.
    const { noAuth } = await import("@/auth/mode");
    if (!noAuth()) {
      const { oidc } = await import("@/auth/oidc");
      oidc();
    }

    // Throws on a HOME_URL that is not an http(s) address.
    const { homeUrl } = await import("@/home-url");
    homeUrl();

    const { runMigrations } = await import("@/db/migrate");
    await runMigrations();

    const { startPriceScheduler } = await import("@/price/scheduler");
    startPriceScheduler();
    const { startExpertScheduler } = await import("@/expert/scheduler");
    startExpertScheduler();
  }
}
