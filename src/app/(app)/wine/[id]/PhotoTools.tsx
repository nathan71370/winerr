"use client";

import { useRef, useState, useTransition } from "react";
import { replaceWinePhotoAction, removeWinePhotoAction, searchWinePhotoAction } from "@/images/actions";
import { downscaleToBase64 } from "@/lib/downscale-image";
import { useT } from "@/i18n/client";

// Under the wine's picture: replace it with one's own, remove it, or (when
// there is none) look for one on the web.
export function PhotoTools({ wineId, hasImage, canSearch }: { wineId: string; hasImage: boolean; canSearch: boolean }) {
  const t = useT();
  const w = t.wine;
  const camera = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = (work: () => Promise<{ ok: true } | { error: string }>) =>
    start(async () => {
      setError(null);
      try {
        const r = await work();
        if ("error" in r) setError(t.errors[r.error] ?? r.error);
      } catch {
        setError(t.errors.badImage);
      }
    });

  const onPicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (picked) run(async () => replaceWinePhotoAction(wineId, await downscaleToBase64(picked, 1000)));
  };

  return (
    <div className="photo-tools">
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={onPicked} />
      <input ref={file} type="file" accept="image/*" hidden onChange={onPicked} />
      <button type="button" className="link camera-only" disabled={busy} onClick={() => camera.current?.click()}>
        {w.photoTake}
      </button>
      <button type="button" className="link" disabled={busy} onClick={() => file.current?.click()}>
        {hasImage ? w.photoReplace : w.photoAdd}
      </button>
      {hasImage && (
        <button
          type="button" className="link danger" disabled={busy}
          onClick={() => { if (window.confirm(w.photoConfirmRemove)) run(() => removeWinePhotoAction(wineId)); }}
        >
          {w.photoRemove}
        </button>
      )}
      {!hasImage && canSearch && (
        <button type="button" className="link" disabled={busy} onClick={() => run(() => searchWinePhotoAction(wineId))}>
          {w.photoSearch}
        </button>
      )}
      {busy && <span className="small muted" aria-live="polite">{w.photoBusy}</span>}
      {error && <span className="small form-error" role="alert">{error}</span>}
    </div>
  );
}
