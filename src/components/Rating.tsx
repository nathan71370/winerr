"use client";

import { starFills } from "@/reviews/rating";
import { useT } from "@/i18n/client";

// Score out of 5 in half points — the app's one coloured element. Each step
// holds two buttons (left half, right half) when `onRate` is given.
export function Rating({ value, onRate }: { value: number | null; onRate?: (rating: number) => void }) {
  const t = useT();
  const fills = starFills(value ?? 0);
  return (
    <div className="rating" role="group" aria-label={value != null ? t.list.scoreLabel(value) : t.wine.rate}>
      <div className="rating-track">
        {fills.map((fill, i) => (
          <span key={i} className="rating-step" data-fill={fill}>
            {onRate && [i + 0.5, i + 1].map((r) => (
              <button key={r} type="button" aria-label={`${r} ${t.wine.outOf}`} aria-pressed={value === r} onClick={() => onRate(r)} />
            ))}
          </span>
        ))}
      </div>
      {value != null && <span className="rating-value">{value.toLocaleString(t.locale)} <small>{t.wine.outOf}</small></span>}
    </div>
  );
}
