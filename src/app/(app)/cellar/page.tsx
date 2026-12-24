import Link from "next/link";
import { requireUserId } from "@/auth/require-user";
import { listCellar } from "@/cellar/queries";
import { markDrunkAction } from "@/cellar/actions";
import { filterAndSort, filterOptions, type CellarParams } from "@/cellar/filters";
import { drinkStatus, drinkLabel } from "@/cellar/drink-status";
import { latestSnapshots } from "@/price/queries";
import { cellarValue } from "@/price/valuation";
import { countRebuy } from "@/rebuy/store";
import { getT } from "@/i18n/server";
import { TopTools } from "@/components/TopTools";
import { WineTile } from "@/components/WineTile";
import { CellarFilters, type FilterValues } from "./CellarFilters";

const WINDOWS = ["young", "ready", "soon", "past"] as const;
const SORTS = ["recent", "name", "vintage", "drink", "price", "rating"] as const;
const COLOR_ORDER = ["rouge", "blanc", "rose", "effervescent"];

export default async function CellarPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const userId = await requireUserId();
  const t = await getT();
  const sp = await searchParams;
  const one = <T extends string>(v: string | undefined, allowed: readonly T[]): T | undefined => (allowed.includes(v as T) ? (v as T) : undefined);
  const params: CellarParams = {
    q: sp.q?.slice(0, 100) || undefined,
    color: sp.color || undefined,
    region: sp.region || undefined,
    status: sp.status === "drunk" ? "drunk" : "in_cellar",
    sort: one(sp.sort, SORTS) ?? "recent",
    window: one(sp.window, WINDOWS),
  };
  const values: FilterValues = { q: params.q ?? "", status: params.status!, color: params.color ?? "", region: params.region ?? "", window: params.window ?? "", sort: params.sort! };

  const all = await listCellar(userId);
  const bottles = filterAndSort(all, params);
  const options = filterOptions(all);
  const inCellar = all.filter((b) => b.status === "in_cellar");
  const snapshots = await latestSnapshots([...new Set(inCellar.map((b) => b.wineId))]);
  const value = cellarValue(inCellar.map((b) => ({
    quantity: b.quantity,
    volumeMl: b.volumeMl,
    purchasePrice: b.purchasePrice != null ? Number(b.purchasePrice) : null,
    estimate: snapshots.get(b.wineId)?.estimate ?? null,
  })));
  const eur = (n: number) => `${Math.round(n).toLocaleString(t.locale)} €`;
  const year = new Date().getFullYear();
  const rebuyCount = await countRebuy(userId);
  const filtered = Object.keys(sp).some((k) => k !== "sort" && sp[k]);

  return (
    <div className="page">
      <header className="top">
        <h1>{t.list.title}</h1>
        <Link href="/cellar/add" className="btn btn-sm">+ {t.nav.add}</Link>
        <TopTools />
      </header>

      {inCellar.length > 0 && (
        <div className="stats">
          <div className="stat"><b>{inCellar.reduce((s, b) => s + b.quantity, 0)}</b><span>{t.list.statBottles}</span></div>
          <div className="stat"><b>{new Set(inCellar.map((b) => b.wineId)).size}</b><span>{t.list.statRefs}</span></div>
          {value.estimated > 0 && (
            <div className="stat">
              <b>{eur(value.estimated)}{value.deltaPct != null && <small> {value.deltaPct >= 0 ? "+" : ""}{value.deltaPct} %</small>}</b>
              <span>{t.list.statValue}</span>
            </div>
          )}
          {value.purchase > 0 && <div className="stat"><b>{eur(value.purchase)}</b><span>{t.list.statPaid}</span></div>}
        </div>
      )}

      {(all.length > 0 || rebuyCount > 0) && (
        <nav className="shortcuts" aria-label={t.list.shortcuts}>
          {inCellar.length > 0 && <Link href="/tonight" className="shortcut">{t.tonight.shortcut}</Link>}
          <Link href="/rebuy" className="shortcut">{t.rebuy.shortcut(rebuyCount)}</Link>
        </nav>
      )}

      {all.length > 0 && (
        <CellarFilters values={values} regions={options.regions.sort((a, b) => a.localeCompare(b))} colors={COLOR_ORDER.filter((c) => options.colors.includes(c))} />
      )}

      {bottles.length === 0 ? (
        <div className="empty dashed">
          <h2>{all.length === 0 ? t.list.empty : t.list.noMatch}</h2>
          {all.length === 0
            ? <Link href="/cellar/add" className="btn">{t.list.emptyHint}</Link>
            : filtered && <Link href="/cellar" className="btn btn-quiet">{t.list.clear}</Link>}
        </div>
      ) : (
        <>
          <p className="count">{t.bottles(bottles.reduce((s, b) => s + b.quantity, 0))} · {t.references(new Set(bottles.map((b) => b.wineId)).size)}</p>
          <ul className="rows">
            {bottles.map((b) => {
              const ds = drinkStatus(b.drinkFrom, b.drinkTo, year);
              const name = `${b.producer}${b.cuvee ? ` ${b.cuvee}` : ""}${b.vintage ? ` ${b.vintage}` : ""}`;
              return (
                <li key={b.itemId} className="row">
                  <WineTile wineId={b.wineId} color={b.color} vintage={b.vintage} imageAt={b.imageAt} />
                  <div>
                    <Link href={`/wine/${b.wineId}`} className="row-name">
                      {b.producer}{b.cuvee && <span> {b.cuvee}</span>}{b.vintage ? ` ${b.vintage}` : ""}
                    </Link>
                    <div className="row-meta">
                      <b className="num">×{b.quantity}</b>
                      {b.volumeMl !== 750 && <b>{t.size(b.volumeMl)}</b>}
                      {b.region && <span>{b.region}</span>}
                      {b.purchasePrice != null && <span className="num">{Number(b.purchasePrice).toLocaleString(t.locale)} €</span>}
                      {ds && <span className="status" data-key={ds.key}>{drinkLabel(t, ds)}</span>}
                    </div>
                  </div>
                  <div className="row-side">
                    {b.rating != null && <span className="sticker" aria-label={t.list.scoreLabel(Number(b.rating))}>{Number(b.rating).toLocaleString(t.locale)}</span>}
                    {b.status === "in_cellar" && (
                      <form action={markDrunkAction}>
                        <input type="hidden" name="itemId" value={b.itemId} />
                        <button className="btn btn-quiet btn-sm" aria-label={t.list.drinkOneLabel(name)}>{t.list.drinkOne}</button>
                      </form>
                    )}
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
