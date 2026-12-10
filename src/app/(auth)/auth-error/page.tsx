import Link from "next/link";
import { getT } from "@/i18n/server";

export const dynamic = "force-dynamic";

/**
 * Where one lands when the sign-in service doesn't answer, or when the person
 * cannot be given an account here. A page of its own on purpose: sending
 * people back to sign-in would loop. Needs no session and no database (the container
 * healthcheck fetches it).
 */
export default async function AuthErrorPage() {
  const t = await getT();
  return (
    <main role="alert" className="empty full">
      <span className="wordmark">Winerr</span>
      <h2>{t.auth.downTitle}</h2>
      <p className="muted" style={{ maxWidth: 380 }}>{t.auth.downBody}</p>
      <Link href="/" className="btn">{t.auth.retry}</Link>
    </main>
  );
}
