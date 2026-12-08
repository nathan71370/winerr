"use client";

import { useState } from "react";
import { Rating } from "@/components/Rating";
import { upsertReviewAction } from "@/reviews/actions";
import { useT } from "@/i18n/client";

export function ReviewForm({ wineId, initialRating, initialNote, initialDate }: { wineId: string; initialRating: number | null; initialNote: string; initialDate: string }) {
  const t = useT();
  const [rating, setRating] = useState<number | null>(initialRating);

  return (
    <form action={upsertReviewAction} className="form">
      <input type="hidden" name="wineId" value={wineId} />
      <input type="hidden" name="rating" value={rating ?? ""} />
      <Rating value={rating} onRate={setRating} />
      <textarea name="tastingNote" className="textarea" defaultValue={initialNote} placeholder={t.wine.notePlaceholder} aria-label={t.wine.notePlaceholder} />
      <div className="form-actions">
        <label className="inline">
          <span>{t.wine.tastedAt}</span>
          <input type="date" name="tastedAt" className="field" defaultValue={initialDate} />
        </label>
        <button className="btn" disabled={rating == null}>{t.wine.save}</button>
      </div>
    </form>
  );
}
