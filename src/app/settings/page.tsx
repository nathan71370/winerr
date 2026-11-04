import { requireUserId } from "@/auth/require-user";
import { getSettingsState } from "@/settings/queries";
import { SettingsForm } from "./SettingsForm";
import { logoutUrl } from "limperiam-auth-client";

export default async function SettingsPage() {
  const userId = await requireUserId();
  const state = await getSettingsState(userId);

  return (
    <main className="page" style={{ maxWidth: 520 }}>
      <a href="/cellar" style={{ fontSize: "var(--t-small)" }}>← Ma cave</a>
      <h1 style={{ fontSize: "var(--t-h1)", marginTop: "var(--s-3)" }}>Réglages</h1>
      <SettingsForm state={state} />
      {/* POST, never a link: limperiam-auth's logout refuses GET. On phones this
          is the only way out — the list header's link is desktop-only. */}
      <form method="post" action={logoutUrl()} style={{ marginTop: "var(--s-7)", borderTop: "1px dashed var(--line)", paddingTop: "var(--s-5)" }}>
        <button style={{ width: "100%", minHeight: 44, background: "none", border: "1px solid var(--line)", borderRadius: "var(--radius-pill)", color: "var(--ink-soft)", cursor: "pointer", fontSize: "var(--t-small)" }}>Se déconnecter</button>
      </form>
    </main>
  );
}
