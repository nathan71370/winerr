import Link from "next/link";
import { requireUserId } from "@/auth/require-user";
import { listCellar } from "@/cellar/queries";
import { COLORS } from "@/tonight/tonight";
import { getT } from "@/i18n/server";
import { TopTools } from "@/components/TopTools";
import { TonightPicker } from "./TonightPicker";

// "What do we open": a colour, a price not to go over, and a bottle is drawn
// among the ones of the cellar that are at their peak.
export default async function TonightPage() {
  const userId = await requireUserId();
  const t = await getT();
  const inCellar = (await listCellar(userId)).filter((b) => b.status === "in_cellar" && b.quantity > 0);
  const colors = COLORS.filter((c) => inCellar.some((b) => b.color === c));

  return (
    <div className="page page-narrow">
      <header className="top">
        <h1>{t.tonight.title}</h1>
        <TopTools />
      </header>
      <p className="muted pairing-lead">{t.tonight.lead}</p>
      {inCellar.length === 0 ? (
        <div className="empty dashed">
          <h2>{t.list.empty}</h2>
          <Link href="/cellar/add" className="btn">{t.list.emptyHint}</Link>
        </div>
      ) : (
        <TonightPicker colors={colors} />
      )}
    </div>
  );
}
