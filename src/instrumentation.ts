// Runs once when the server process starts. We use it to apply database
// migrations on boot so a fresh deployment (e.g. via Komodo) is self-contained.
// The dynamic import lives INSIDE the `=== "nodejs"` check so Next only bundles
// the Node-only migration code (postgres driver) for the Node runtime, never edge.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Fail fast at BOOT (never at build — the Docker builder stage has no
    // runtime env) when required configuration is missing.
    //
    // AUTH_SECRET no longer signs sessions (limperiam-auth does that): it is
    // the key the per-user AI settings are encrypted with (`src/lib/crypto.ts`).
    // Keep the SAME value across deployments, or every stored key becomes
    // undecryptable.
    if (!process.env.AUTH_SECRET) throw new Error("AUTH_SECRET is not set");
    if (!process.env.AUTH_INTERNAL_URL) {
      throw new Error("AUTH_INTERNAL_URL is not set (e.g. http://limperiam-auth:3000)");
    }
    if (!process.env.AUTH_PUBLIC_URL?.startsWith("https://")) {
      // The session cookie is Secure: an http origin would never receive it
      // and sign-in would loop without a usable error.
      throw new Error("AUTH_PUBLIC_URL must be set and https (e.g. https://auth.limperiam.com)");
    }

    const { runMigrations } = await import("@/db/migrate");
    await runMigrations();

    const { startPriceScheduler } = await import("@/price/scheduler");
    startPriceScheduler();
  }
}
