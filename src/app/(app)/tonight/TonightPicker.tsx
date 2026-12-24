"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { drawTonightAction, type DrawResult } from "@/tonight/actions";
import { PRICE_MAX } from "@/tonight/tonight";
import { drinkLabel } from "@/cellar/drink-status";
import { WineTile } from "@/components/WineTile";
import { useT } from "@/i18n/client";

type Drawn = Extract<DrawResult, { bottle: unknown }>;

// The colour and the price go to the server, which draws in the member's own
// cellar; the wines already shown are remembered here so "Another one" brings
// a different bottle until the round is over.
export function TonightPicker({ colors }: { colors: string[] }) {
  const t = useT();
  const o = t.tonight;
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const card = useRef<HTMLElement>(null);
  const shownId = drawn?.bottle.wineId;

  // On a phone the card lands under the form: bring it into view.
  useEffect(() => {
    if (!shownId) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    card.current?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  }, [shownId]);

  const run = (color: string | null, maxPrice: number | string | null, already: string[]) =>
    start(async () => {
      setError(null);
      try {
        const r = await drawTonightAction(color, maxPrice, already);
        if ("error" in r) { setDrawn(null); setSeen([]); setError(t.errors[r.error] ?? r.error); return; }
        setDrawn(r);
        setSeen(r.restarted ? [r.bottle.wineId] : [...already, r.bottle.wineId]);
      } catch {
        setError(t.errors.unauth);
      }
    });

  const eur = (n: number) => `${n.toLocaleString(t.locale, { maximumFractionDigits: 2 })} €`;
  const b = drawn?.bottle;

  return (
    <>
      <form
        className="form tonight-form"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          run(String(data.get("color") ?? ""), String(data.get("maxPrice") ?? ""), []);
        }}
      >
        <fieldset>
          <legend>{o.color}</legend>
          <div className="seg tonight-seg">
            <label><input type="radio" name="color" value="" defaultChecked />{o.anyColor}</label>
            {colors.map((c) => (
              <label key={c}><input type="radio" name="color" value={c} />{t.colors[c]}</label>
            ))}
          </div>
        </fieldset>
        <label>
          <span>{o.maxPrice}</span>
          <input name="maxPrice" className="field" type="number" inputMode="decimal" min={1} max={PRICE_MAX} step="any" placeholder={o.noLimit} autoComplete="off" enterKeyHint="go" />
        </label>
        <div className="form-actions">
          <button className="btn" disabled={busy}>{drawn ? o.drawAgain : o.draw}</button>
        </div>
      </form>

      <div aria-live="polite">
        {error && <p className="small form-error" role="alert">{error}</p>}
        {drawn && b && (
          <section className="tonight-card" aria-busy={busy} ref={card}>
            <p className="tonight-kicker">{o.open}</p>
            <div className="wine-head">
              <WineTile wineId={b.wineId} color={b.color} vintage={b.vintage} imageAt={b.imageAt == null ? null : new Date(b.imageAt)} large />
              <div>
                <h2>
                  <Link href={`/wine/${b.wineId}`}>{b.producer}{b.vintage ? ` ${b.vintage}` : ""}</Link>
                  {b.cuvee && <span>{b.cuvee}</span>}
                </h2>
                <div className="facts">
                  <span className="status" data-key={b.drink.key}>{drinkLabel(t, b.drink)}</span>
                  {b.color && <span className="fact">{t.colors[b.color] ?? b.color}</span>}
                  {b.region && <span className="fact">{b.region}</span>}
                  {b.volumeMl !== 750 && <span className="fact">{t.size(b.volumeMl)}</span>}
                  <span className="fact num">{t.bottles(b.quantity)}</span>
                  {b.price != null && <span className="fact num">{b.estimated ? o.estimated(eur(b.price)) : t.rebuy.paid(eur(b.price))}</span>}
                  {b.rating != null && <span className="fact num">{t.list.scoreLabel(b.rating)}</span>}
                </div>
              </div>
            </div>

            <div className="tonight-where">
              <h3>{o.where}</h3>
              {b.spots.length > 0 ? (
                <ul>
                  {b.spots.map((s) => (
                    <li key={`${s.unit}:${s.compartment}`}><b>{s.unit} · {s.compartment}</b> <span className="num muted">×{s.quantity}</span></li>
                  ))}
                </ul>
              ) : (
                <p className="muted">{o.notStored}</p>
              )}
              {b.spots.length > 0 && <Link href={`/cave?wine=${b.wineId}`} className="link small">{t.wine.locate}</Link>}
            </div>

            <div className="form-actions">
              {drawn.choices > 1 && (
                <button type="button" className="btn" disabled={busy} onClick={() => run(drawn.color, drawn.maxPrice, seen)}>{o.another}</button>
              )}
              <Link href={`/wine/${b.wineId}`} className="btn btn-quiet">{o.sheet}</Link>
            </div>
            <p className="small muted">{drawn.restarted ? o.roundOver(drawn.choices) : o.choices(drawn.choices)}</p>
          </section>
        )}
      </div>
    </>
  );
}
