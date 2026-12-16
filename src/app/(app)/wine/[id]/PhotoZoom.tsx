"use client";

import { useRef } from "react";
import { useT } from "@/i18n/client";

// The wine's photo as a button: a click opens it at full size in a native
// <dialog> (Escape, the close button or a click anywhere closes it).
export function PhotoZoom({ src, name, children }: { src: string; name: string; children: React.ReactNode }) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="photo-zoom" aria-label={t.wine.photoZoom} title={t.wine.photoZoom} onClick={() => dialog.current?.showModal()}>
        {children}
      </button>
      <dialog ref={dialog} className="lightbox" aria-label={name} onClick={() => dialog.current?.close()}>
        {/* eslint-disable-next-line @next/next/no-img-element -- small DB-served image; no image optimizer on self-host */}
        <img src={src} alt={name} loading="lazy" />
        <button type="button" className="lightbox-close" aria-label={t.wine.photoClose}>×</button>
      </dialog>
    </>
  );
}
