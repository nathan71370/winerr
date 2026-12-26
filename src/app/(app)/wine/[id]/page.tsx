import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUserId } from "@/auth/require-user";
import { getWineWithBottles } from "@/cellar/queries";
import { deleteBottleAction, markDrunkAction } from "@/cellar/actions";
import { drinkStatus, drinkLabel } from "@/cellar/drink-status";
import { latestSnapshots, priceHistory } from "@/price/queries";
import { hasQuoteKeys } from "@/price/service";
import { gainLossPct } from "@/price/valuation";
import { sparklinePoints } from "@/price/sparkline";
import { todayLocalISO } from "@/lib/dates";
import { getUserAIConfig } from "@/settings/queries";
import { getT } from "@/i18n/server";
import { TopTools } from "@/components/TopTools";
import { WineTile } from "@/components/WineTile";
import { ConfirmButton } from "@/components/ConfirmButton";
import { wineImageDate } from "@/images/store";
import { ReviewForm } from "./ReviewForm";
import { PhotoTools } from "./PhotoTools";
import { PhotoZoom } from "./PhotoZoom";
import { ExpertRating } from "./ExpertRating";
import { getExpertRating } from "@/expert/store";
import { canMarkRebuy } from "@/rebuy/rebuy";
import { isMarkedRebuy } from "@/rebuy/store";
import { markRebuyAction, unmarkRebuyAction } from "@/rebuy/actions";

export default async function WinePage({ params }: { params: Promise<{ id: string }> }) {
  const userId = await requireUserId();
  const t = await getT();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const data = await getWineWithBottles(userId, id);
  if (!data) notFound();
  const { wine, bottles, review } = data;
  const ds = drinkStatus(wine.drinkFrom, wine.drinkTo, new Date().getFullYear());
  const imageAt = await wineImageDate(wine.id);

  // Quotes are shared catalogue data: shown to everyone once one exists. Only
  // the "pending" state depends on the viewer having the keys to fetch one.
  const canQuote = hasQuoteKeys(await getUserAIConfig(userId));
  const snapshot = (await latestSnapshots([wine.id])).get(wine.id) ?? null;
  const spark = sparklinePoints((await priceHistory(wine.id)).map((h) => h.estimate), 220, 36);
  const eur = (n: number) => `${n.toLocaleString(t.locale, { maximumFractionDigits: n < 100 ? 2 : 0 })} €`;
  const date = (d: string | Date) => new Date(d).toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric" });
  const name = `${wine.producer}${wine.cuvee ? ` ${wine.cuvee}` : ""}${wine.vintage ? ` ${wine.vintage}` : ""}`;

  const expert = await getExpertRating(wine.id);
  // "To buy again" is offered once the last bottle is gone; a mark stays
  // visible (and removable) whatever happened to the lines since.
  const rebuyMarked = await isMarkedRebuy(userId, wine.id);
  const rebuyOffered = !rebuyMarked && canMarkRebuy(bottles);
  const tile = <WineTile wineId={wine.id} color={wine.color} vintage={wine.vintage} imageAt={imageAt} large />;

  return (
    <div className="page">
      <header className="top">
        <Link href="/cellar" className="back" style={{ marginRight: "auto" }}>← {t.wine.back}</Link>
        <TopTools />
      </header>

      <div className="wine-head">
        <div className="wine-photo">
          {imageAt ? (
            <PhotoZoom src={`/api/wine-image/${wine.id}?v=${imageAt.getTime()}`} name={name}>{tile}</PhotoZoom>
          ) : tile}
          {bottles.length > 0 && <PhotoTools wineId={wine.id} hasImage={imageAt != null} canSearch={canQuote} />}
        </div>
        <div>
          <h1>{wine.producer}{wine.cuvee && <span>{wine.cuvee}</span>}</h1>
          <div className="facts">
            {wine.vintage && <span className="fact num">{wine.vintage}</span>}
            {wine.color && <span className="fact"><span className="dot" data-color={wine.color} style={{ width: 10, height: 10, borderRadius: "50%" }} />{t.colors[wine.color]}</span>}
            {wine.region && <span className="fact">{wine.region}</span>}
            {wine.country && <span className="fact">{wine.country}</span>}
            {wine.grapes && <span className="fact">{wine.grapes}</span>}
          </div>
        </div>
      </div>

      <div className="duo">
        <section className="surface-block">
          <h3>{t.wine.window}</h3>
          {ds ? (
            <>
              <p className="big">{ds.from}–{ds.to}</p>
              <p className="small" style={{ marginTop: 8 }}>
                <span className="status" data-key={ds.key}>{drinkLabel(t, ds)}</span>
                {wine.drinkWindowConfidence && <span className="muted"> {t.wine.confidence(Math.round(Number(wine.drinkWindowConfidence) * 100))}</span>}
              </p>
            </>
          ) : <p className="big muted">{t.wine.unknown}</p>}
        </section>

        {(snapshot || canQuote) && (
          <section className="surface-block">
            <h3>{t.wine.quote}</h3>
            {snapshot?.estimate != null ? (
              <>
                <p className="big">{eur(snapshot.estimate)} <small className="muted small" style={{ fontWeight: 600, letterSpacing: 0 }}>{t.wine.per75}</small></p>
                <p className="small muted" style={{ marginTop: 8 }}>
                  {snapshot.low != null && snapshot.high != null && `${eur(snapshot.low)} – ${eur(snapshot.high)} · `}
                  {t.wine.estimatedOn(date(snapshot.fetchedAt))}
                </p>
                {spark && (
                  <svg viewBox="0 0 220 36" width={220} height={36} style={{ marginTop: 10, maxWidth: "100%" }} role="img" aria-label={t.wine.trend}>
                    <polyline points={spark} fill="none" stroke="currentColor" strokeWidth={1.5} />
                  </svg>
                )}
              </>
            ) : <p className="muted">{snapshot ? t.wine.unknown : t.wine.pending}</p>}
          </section>
        )}

        {(expert || bottles.length > 0) && (
          <ExpertRating
            wineId={wine.id}
            rating={expert && { score: expert.score, scale: expert.scale, critic: expert.critic, sourceUrl: expert.sourceUrl, vintage: expert.vintage, origin: expert.origin, on: date(expert.fetchedAt) }}
            wineVintage={wine.vintage}
            canEdit={bottles.length > 0}
            canSearch={canQuote}
          />
        )}
      </div>

      <h2 className="section-title">{t.wine.review}</h2>
      <section className="surface-block">
        <ReviewForm
          wineId={wine.id}
          initialRating={review?.rating != null ? Number(review.rating) : null}
          initialNote={review?.tastingNote ?? ""}
          initialDate={review?.tastedAt ?? todayLocalISO()}
        />
      </section>

      <div className="row-between">
        <h2 className="section-title" style={{ margin: 0 }}>{t.wine.myBottles}</h2>
        <Link href={`/cave?wine=${wine.id}`} className="link">{t.wine.locate}</Link>
      </div>
      {bottles.length === 0 ? <p className="muted">{t.wine.none}</p> : (
        <ul className="lines">
          {bottles.map((b) => {
            const buy = b.purchasePrice != null ? Number(b.purchasePrice) : null;
            const pct = buy != null && snapshot?.estimate != null ? gainLossPct(buy, snapshot.estimate * (b.volumeMl / 750)) : null;
            return (
              <li key={b.id} className="line">
                <div>
                  <b className="num">×{b.quantity}</b> · {t.size(b.volumeMl)}
                  {b.status === "drunk" && <> · <span className="muted">{t.wine.drunk}</span></>}
                  <div className="small muted">
                    {buy != null && <span className="num">{eur(buy)}</span>}
                    {pct != null && <b className="num" style={{ color: "var(--ink)" }}> {pct >= 0 ? "+" : ""}{pct} %</b>}
                    {buy != null && b.purchaseDate && " · "}
                    {b.purchaseDate && t.wine.boughtOn(date(b.purchaseDate))}
                  </div>
                </div>
                <div className="line-actions">
                  {b.status === "in_cellar" && (
                    <form action={markDrunkAction}>
                      <input type="hidden" name="itemId" value={b.id} />
                      <button className="btn btn-quiet btn-sm">{t.list.drinkOne}</button>
                    </form>
                  )}
                  <Link href={`/cellar/${b.id}/edit`} className="btn btn-quiet btn-sm">{t.wine.edit}</Link>
                  <form action={deleteBottleAction}>
                    <input type="hidden" name="itemId" value={b.id} />
                    <ConfirmButton className="link danger" message={t.wine.confirmRemove(name)}>{t.wine.remove}</ConfirmButton>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {(rebuyMarked || rebuyOffered) && (
        <div className="line rebuy-line">
          <div>
            <b>{rebuyMarked ? t.rebuy.marked : t.rebuy.markHint}</b>
            {rebuyMarked && <div className="small"><Link href="/rebuy" className="link">{t.rebuy.seeList}</Link></div>}
          </div>
          <form action={rebuyMarked ? unmarkRebuyAction : markRebuyAction} className="line-actions">
            <input type="hidden" name="wineId" value={wine.id} />
            {rebuyMarked
              ? <button className="btn btn-quiet btn-sm" aria-label={t.rebuy.removeLabel(name)}>{t.rebuy.remove}</button>
              : <button className="btn btn-sm">{t.rebuy.mark}</button>}
          </form>
        </div>
      )}
    </div>
  );
}
