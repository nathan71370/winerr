import { logoutUrl } from "limperiam-auth-client";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";

/**
 * Signed in to limperiam-auth, but winerr isn't open to any of their groups.
 * The sign-out button is there to switch accounts: otherwise the cookie shared
 * by every *.limperiam.com app would bring them back here in a loop.
 */
export default async function ForbiddenPage() {
  const t = await getT();
  return (
    <main className="empty full">
      <span className="wordmark">Winerr</span>
      <h2>{t.auth.closedTitle}</h2>
      <p className="muted" style={{ maxWidth: 380 }}>{t.auth.closedBody}</p>
      {/* POST, never a link: limperiam-auth's logout refuses GET so that an
          <img> on a third-party site can't sign people out of every app. */}
      <form method="post" action={logoutUrl()}>
        <button type="submit" className="btn">{t.auth.switchAccount}</button>
      </form>
    </main>
  );
}
