import Link from "next/link";
import { btnStyle } from "../_styles";

export const dynamic = "force-dynamic";

/**
 * Where one lands when limperiam-auth doesn't answer. A page of its own on
 * purpose: the sign-in page is served by the service that is down, sending
 * people there would loop.
 */
export default function AuthErrorPage() {
  return (
    <main role="alert" style={{ maxWidth: 420, margin: "10vh auto", padding: "var(--s-6)" }}>
      <h1 style={{ fontSize: "var(--t-h1)" }}>Connexion indisponible</h1>
      <p style={{ marginTop: "var(--s-4)", color: "var(--ink-soft)" }}>
        Impossible de vérifier qui tu es pour l’instant : le service de connexion ne répond pas.
        Réessaie dans un moment.
      </p>
      <Link href="/" style={{ ...btnStyle, display: "inline-block", marginTop: "var(--s-6)", textDecoration: "none", padding: "var(--s-3) var(--s-5)" }}>
        Réessayer
      </Link>
    </main>
  );
}
