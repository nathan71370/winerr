import { headers } from "next/headers";
import { logoutUrl } from "limperiam-auth-client";
import { auth } from "@/auth/session";
import { redirect } from "next/navigation";
import { getSettingsState } from "@/settings/queries";
import { tokenState } from "@/mcp/tokens";
import { getT } from "@/i18n/server";
import { TopTools } from "@/components/TopTools";
import { SettingsForm } from "./SettingsForm";
import { McpToken } from "./McpToken";

export default async function SettingsPage() {
  const session = await auth();
  if (!session) redirect("/login");
  const userId = session.user.id;
  const t = await getT();
  const [state, token] = await Promise.all([getSettingsState(userId), tokenState(userId)]);
  // Formatted here, not in the client component: its time zone could differ by a day and break hydration.
  const date = (d: Date) => d.toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
  const host = (await headers()).get("host") ?? "winerr.limperiam.com";

  return (
    <div className="page page-narrow">
      <header className="top">
        <h1>{t.settings.title}</h1>
        <TopTools />
      </header>

      <h2 className="section-title">{t.settings.mcp}</h2>
      <McpToken
        url={`https://${host}/mcp`} exists={token.exists}
        createdAt={token.createdAt ? date(token.createdAt) : null} lastUsedAt={token.lastUsedAt ? date(token.lastUsedAt) : null}
      />

      <h2 className="section-title">{t.settings.ai}</h2>
      <SettingsForm state={state} />

      {/* POST, never a link: limperiam-auth's logout refuses GET, so that an
          <img> on a third-party site can't sign people out of every app. */}
      <form method="post" action={logoutUrl()} className="row-between" style={{ marginTop: 12 }}>
        <span className="muted small">{session.user.name} · {session.user.email}</span>
        <button className="btn btn-quiet">{t.settings.signOut}</button>
      </form>
    </div>
  );
}
