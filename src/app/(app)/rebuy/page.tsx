import Link from "next/link";
import { requireUserId } from "@/auth/require-user";
import { listRebuy } from "@/rebuy/store";
import { unmarkRebuyAction } from "@/rebuy/actions";
import { getT } from "@/i18n/server";
import { TopTools } from "@/components/TopTools";
import { WineTile } from "@/components/WineTile";

// The wines to buy again, with the last price paid and the member's score:
// the page to open at the wine shop.
export default async function RebuyPage() {
  const userId = await requireUserId();
  const t = await getT();
  const r = t.rebuy;
  const list = await listRebuy(userId);
  const eur = (n: number) => `${n.toLocaleString(t.locale, { maximumFractionDigits: 2 })} €`;
  const date = (d: string) => new Date(d).toLocaleDateString(t.locale, { month: "long", year: "numeric" });

  return (
    <div className="page">
      <header className="top">
        <h1>{r.title}</h1>
        <TopTools />
      </header>
      <p className="muted pairing-lead">{r.lead}</p>

      {list.length === 0 ? (
        <div className="empty dashed">
          <h2>{r.empty}</h2>
          <p className="muted">{r.emptyHint}</p>
        </div>
      ) : (
        <>
          <p className="count">{t.references(list.length)}</p>
          <ul className="rows">
            {list.map((w) => {
              const name = `${w.producer}${w.cuvee ? ` ${w.cuvee}` : ""}${w.vintage ? ` ${w.vintage}` : ""}`;
              return (
                <li key={w.wineId} className="row">
                  <WineTile wineId={w.wineId} color={w.color} vintage={w.vintage} imageAt={w.imageAt} />
                  <div>
                    <Link href={`/wine/${w.wineId}`} className="row-name">
                      {w.producer}{w.cuvee && <span> {w.cuvee}</span>}{w.vintage ? ` ${w.vintage}` : ""}
                    </Link>
                    <div className="row-meta">
                      {w.paid
                        ? <b className="num">{r.paid(eur(w.paid.price))}</b>
                        : <span>{r.noPrice}</span>}
                      {w.paid && w.paid.volumeMl !== 750 && <span>{t.size(w.paid.volumeMl)}</span>}
                      {w.paid?.date && <span>{date(w.paid.date)}</span>}
                      {w.region && <span>{w.region}</span>}
                    </div>
                  </div>
                  <div className="row-side">
                    {w.rating != null && <span className="sticker" aria-label={t.list.scoreLabel(Number(w.rating))}>{Number(w.rating).toLocaleString(t.locale)}</span>}
                    <form action={unmarkRebuyAction}>
                      <input type="hidden" name="wineId" value={w.wineId} />
                      <button className="btn btn-quiet btn-sm" aria-label={r.removeLabel(name)}>{r.remove}</button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
