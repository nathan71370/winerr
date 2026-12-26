"use client";

import { useState, useTransition } from "react";
import { Select } from "@azrodorza/inkrr/react";
import { removeExpertRatingAction, saveExpertRatingAction, searchExpertRatingAction } from "@/expert/actions";
import { SCALES, formatScore, otherVintage } from "@/expert/rating";
import { useT } from "@/i18n/client";

type Shown = { score: number; scale: number; critic: string; sourceUrl: string | null; vintage: number | null; origin: "web" | "manual"; on: string };

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

// The score a critic or a guide published for this wine, always with who gave
// it and a link to the page when there is one. It can be looked up on the web
// (with the account's keys), typed in by hand, corrected or removed.
export function ExpertRating({ wineId, rating, wineVintage, canEdit, canSearch }: { wineId: string; rating: Shown | null; wineVintage: number | null; canEdit: boolean; canSearch: boolean }) {
  const t = useT();
  const w = t.wine;
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const otherYear = rating && otherVintage(rating.vintage, wineVintage);

  const run = (work: () => Promise<{ ok: true } | { error: string }>, after?: () => void) =>
    start(async () => {
      setError(null);
      try {
        const r = await work();
        if ("error" in r) setError(t.errors[r.error] ?? r.error);
        else after?.();
      } catch {
        setError(t.errors.unauth);
      }
    });

  return (
    <section className="surface-block expert">
      <h3>{w.expert}</h3>
      {rating ? (
        <>
          <p className="big">{formatScore(rating.score, rating.scale, t.locale)}</p>
          {otherYear && <p className="small" style={{ marginTop: 8 }}>{w.expertOtherVintage(otherYear)}</p>}
          <p className="small" style={{ marginTop: 8 }}>
            <b>{rating.critic}</b>
            <span className="muted">
              {" · "}{rating.origin === "web" ? w.expertFoundOn(rating.on) : w.expertTypedOn(rating.on)}
              {rating.sourceUrl && <>{" · "}<a className="link small" href={rating.sourceUrl} target="_blank" rel="noopener noreferrer">{w.expertSource(hostOf(rating.sourceUrl))}</a></>}
            </span>
          </p>
        </>
      ) : <p className="big muted">{w.unknown}</p>}

      {canEdit && !editing && (
        <div className="expert-tools">
          {canSearch && (
            <button type="button" className="link" disabled={busy} onClick={() => run(() => searchExpertRatingAction(wineId))}>
              {rating ? w.expertSearchAgain : w.expertSearch}
            </button>
          )}
          <button type="button" className="link" disabled={busy} onClick={() => { setError(null); setEditing(true); }}>
            {rating ? w.edit : w.expertEnter}
          </button>
          {rating && (
            <button
              type="button" className="link danger" disabled={busy}
              onClick={() => { if (window.confirm(w.expertConfirmRemove)) run(() => removeExpertRatingAction(wineId)); }}
            >
              {w.photoRemove}
            </button>
          )}
          {busy && <span className="small muted" aria-live="polite">{w.expertBusy}</span>}
        </div>
      )}

      {canEdit && editing && (
        <form
          className="form expert-form"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const get = (k: string) => String(f.get(k) ?? "");
            run(() => saveExpertRatingAction(wineId, { score: get("score"), scale: get("scale"), critic: get("critic"), url: get("url"), vintage: get("vintage") }), () => setEditing(false));
          }}
        >
          <div className="expert-score">
            <label>
              <span>{w.expertScore}</span>
              <input name="score" className="field" inputMode="decimal" required defaultValue={rating ? String(rating.score).replace(".", t.locale.startsWith("fr") ? "," : ".") : ""} />
            </label>
            <label>
              <span>{w.expertScale}</span>
              <Select name="scale" defaultValue={String(rating?.scale ?? 100)} options={SCALES.map((s) => ({ value: String(s), label: `/${s}` }))} />
            </label>
          </div>
          <label>
            <span>{w.expertCritic}</span>
            <input name="critic" className="field" required maxLength={80} defaultValue={rating?.critic ?? ""} placeholder="Wine Spectator, La RVF…" />
          </label>
          <label>
            <span>{w.expertVintage}</span>
            <input name="vintage" className="field" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} defaultValue={rating?.vintage ?? wineVintage ?? ""} />
          </label>
          <label>
            <span>{w.expertUrl}</span>
            <input name="url" className="field" type="url" inputMode="url" maxLength={500} defaultValue={rating?.sourceUrl ?? ""} placeholder="https://" />
          </label>
          <div className="form-actions">
            <button type="button" className="btn btn-quiet btn-sm" disabled={busy} onClick={() => { setError(null); setEditing(false); }}>{w.cancel}</button>
            <button className="btn btn-sm" disabled={busy}>{w.save}</button>
          </div>
        </form>
      )}
      {error && <p className="small form-error" role="alert" style={{ marginTop: 8 }}>{error}</p>}
    </section>
  );
}
