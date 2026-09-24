import { logoutUrl } from "limperiam-auth-client";
import { btnStyle } from "../_styles";

export const dynamic = "force-dynamic";

/**
 * Signed in to limperiam-auth, but winerr isn't open to any of their groups.
 * The sign-out button is there to switch accounts: otherwise the cookie shared
 * by every *.limperiam.com app would bring them back here in a loop.
 */
export default function ForbiddenPage() {
  return (
    <main style={{ maxWidth: 420, margin: "10vh auto", padding: "var(--s-6)" }}>
      <h1 style={{ fontSize: "var(--t-h1)" }}>Cave fermée</h1>
      <p style={{ marginTop: "var(--s-4)", color: "var(--ink-soft)" }}>
        Ton compte est bien connecté, mais winerr ne t’est pas ouvert. Demande à l’admin de te
        donner l’accès.
      </p>
      {/* POST, never a link: limperiam-auth's logout refuses GET so that an
          <img> on a third-party site can't sign people out of every app. */}
      <form method="post" action={logoutUrl()} style={{ marginTop: "var(--s-6)" }}>
        <button type="submit" style={{ ...btnStyle, padding: "var(--s-3) var(--s-5)" }}>
          Changer de compte
        </button>
      </form>
    </main>
  );
}
