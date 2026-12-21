"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { pairDishAction, type PairedBottle } from "@/pairing/actions";
import { DISH_MAX } from "@/pairing/pairing";
import { drinkLabel } from "@/cellar/drink-status";
import { WineTile } from "@/components/WineTile";
import { useT } from "@/i18n/client";

// The dish goes to the AI of the account; what comes back is up to three
// bottles of the member's own cellar, each with one sentence.
export function PairingForm({ hasAI }: { hasAI: boolean }) {
  const t = useT();
  const p = t.pairing;
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<{ dish: string; bottles: PairedBottle[] } | null>(null);

  if (!hasAI) {
    return (
      <div className="empty dashed">
        <h2>{p.needKeysTitle}</h2>
        <Link href="/settings" className="btn">{p.needKeysLink}</Link>
      </div>
    );
  }

  return (
    <>
      <form
        className="form pairing-form"
        onSubmit={(e) => {
          e.preventDefault();
          const dish = String(new FormData(e.currentTarget).get("dish") ?? "");
          start(async () => {
            setError(null);
            try {
              const r = await pairDishAction(dish);
              if ("error" in r) { setFound(null); setError(t.errors[r.error] ?? r.error); }
              else setFound(r);
            } catch {
              setError(t.errors.unauth);
            }
          });
        }}
      >
        <label>
          <span>{p.dish}</span>
          <input name="dish" className="field" required minLength={2} maxLength={DISH_MAX} placeholder={p.placeholder} autoComplete="off" enterKeyHint="search" />
        </label>
        <div className="form-actions">
          <button className="btn" disabled={busy}>{busy ? p.busy : p.find}</button>
        </div>
      </form>

      <div aria-live="polite">
        {error && <p className="small form-error" role="alert">{error}</p>}
        {found && !busy && (
          <section className="pairing-found">
            <h2>{p.foundFor(found.dish)}</h2>
            <ul className="rows">
              {found.bottles.map((b) => (
                <li key={b.wineId} className="row pairing-row">
                  <WineTile wineId={b.wineId} color={b.color} vintage={b.vintage} imageAt={b.imageAt == null ? null : new Date(b.imageAt)} />
                  <div>
                    <Link href={`/wine/${b.wineId}`} className="row-name">
                      {b.producer}{b.cuvee && <span> {b.cuvee}</span>}{b.vintage ? ` ${b.vintage}` : ""}
                    </Link>
                    <div className="row-meta">
                      <b className="num">×{b.quantity}</b>
                      {b.region && <span>{b.region}</span>}
                      {b.drink && <span className="status" data-key={b.drink.key}>{drinkLabel(t, b.drink)}</span>}
                    </div>
                    {b.why && <p className="pairing-why">{b.why}</p>}
                  </div>
                </li>
              ))}
            </ul>
            <p className="small muted">{p.note}</p>
          </section>
        )}
      </div>
    </>
  );
}
