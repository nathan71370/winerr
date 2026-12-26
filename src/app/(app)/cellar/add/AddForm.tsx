"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { addBottleAction } from "@/cellar/actions";
import { searchWinesAction } from "./search-action";
import { identifyLabelAction } from "@/cellar/add/identify-action";
import { enrichWineAction } from "@/cellar/add/enrich-action";
import { downscaleToBase64 } from "@/lib/downscale-image";
import { useT } from "@/i18n/client";
import { TopTools } from "@/components/TopTools";
import { WineFields, PurchaseFields, type BottleForm } from "@/components/BottleFields";

type Suggestion = {
  lwin: string; displayName: string | null; producer: string | null;
  wine: string | null; region: string | null; country: string | null; colour: string | null;
};

const colourToColor: Record<string, string> = {
  Red: "rouge", White: "blanc", "Rosé": "rose", Rose: "rose", Sparkling: "effervescent",
};

export default function AddBottlePage({ ai }: { ai: { canIdentify: boolean; canEnrich: boolean } }) {
  const t = useT();
  const [state, action, pending] = useActionState(addBottleAction, null);
  const [lwinCode, setLwinCode] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [identifying, setIdentifying] = useState(false);
  const [identifyMsg, setIdentifyMsg] = useState<string | null>(null);
  const [photoB64, setPhotoB64] = useState("");
  const [enriching, setEnriching] = useState(false);
  const [enrichMsg, setEnrichMsg] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [drinkFrom, setDrinkFrom] = useState("");
  const [drinkTo, setDrinkTo] = useState("");
  const [marketPriceEur, setMarketPriceEur] = useState("");
  const [form, setForm] = useState<BottleForm>({
    producer: "", cuvee: "", vintage: "", region: "", country: "", color: "rouge", grapes: "",
    quantity: "1", volumeMl: "750", purchasePrice: "", purchaseDate: "",
  });
  const set = (k: keyof BottleForm, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function onSearch(q: string) {
    set("producer", q);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (q.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    searchTimer.current = setTimeout(async () => {
      setSuggestions(await searchWinesAction(q));
    }, 300);
  }
  function pick(s: Suggestion) {
    if (searchTimer.current) {
      clearTimeout(searchTimer.current);
      searchTimer.current = null;
    }
    setForm((f) => ({
      ...f,
      producer: s.producer ?? s.displayName ?? "",
      cuvee: s.wine ?? "",
      region: s.region ?? "",
      country: s.country ?? "",
      color: colourToColor[s.colour ?? ""] ?? "rouge",
    }));
    setLwinCode(s.lwin);
    setSuggestions([]);
  }

  // Merge non-null enrichment into the form WITHOUT overwriting fields the user
  // (or the label read) already filled. Pre-fills purchase price from the found
  // market price, and remembers a product image URL (best-effort).
  function applyEnrichment(en: {
    region: string | null; country: string | null; grapes: string | null;
    description: string | null; priceEur: number | null; imageUrl: string | null;
    drinkFrom: number | null; drinkTo: number | null;
  }) {
    setForm((f) => ({
      ...f,
      region: f.region || (en.region ?? ""),
      country: f.country || (en.country ?? ""),
      grapes: f.grapes || (en.grapes ?? ""),
      purchasePrice: f.purchasePrice || (en.priceEur != null ? String(en.priceEur) : ""),
    }));
    if (en.imageUrl) setImageUrl(en.imageUrl);
    if (en.drinkFrom != null) setDrinkFrom(String(en.drinkFrom));
    if (en.drinkTo != null) setDrinkTo(String(en.drinkTo));
    setMarketPriceEur(en.priceEur != null ? String(en.priceEur) : "");
    setEnrichMsg(en.description || t.form.enriched);
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setIdentifyMsg(null);
    setIdentifying(true);
    try {
      const base64 = await downscaleToBase64(file);
      setPhotoB64(base64);
      const res = await identifyLabelAction(base64, "image/jpeg");
      if ("error" in res) {
        setIdentifyMsg(t.errors[res.error] ?? res.error);
        return;
      }
      const e = res.extraction;
      setForm((f) => ({
        ...f,
        producer: e.producer ?? f.producer,
        cuvee: e.cuvee ?? "",
        vintage: e.vintage != null ? String(e.vintage) : "",
        region: e.region ?? "",
        country: e.country ?? "",
        color: e.color ?? "rouge",
        grapes: e.grapes ?? "",
      }));
      setLwinCode("");
      setSuggestions([]);
      setIdentifyMsg(t.form.identified(Math.round(e.confidence * 100)));
      if (e.producer) {
        setEnriching(true);
        try {
          const er = await enrichWineAction(e.producer, e.cuvee, e.vintage ?? null);
          if ("enrichment" in er) applyEnrichment(er.enrichment);
        } finally {
          setEnriching(false);
        }
      }
    } catch {
      setIdentifyMsg(t.errors.badImage);
    } finally {
      setIdentifying(false);
    }
  }

  function onPicked(ev: React.ChangeEvent<HTMLInputElement>) {
    const picked = ev.target.files?.[0];
    ev.target.value = ""; // the same picture can be picked again
    onPhoto(picked);
  }

  async function onEnrich() {
    if (form.producer.trim().length < 2) {
      setEnrichMsg(t.errors.needProducer);
      return;
    }
    setEnriching(true);
    setEnrichMsg(null);
    try {
      const er = await enrichWineAction(
        form.producer,
        form.cuvee || null,
        form.vintage ? Number(form.vintage) : null,
      );
      if ("error" in er) setEnrichMsg(t.errors[er.error] ?? er.error);
      else applyEnrichment(er.enrichment);
    } finally {
      setEnriching(false);
    }
  }

  const fail = (code: string) => t.errors[code] ?? code;

  return (
    <div className="page page-narrow">
      <header className="top">
        <h1>{t.form.addTitle}</h1>
        <TopTools />
      </header>
      {ai.canIdentify && (
        <section className="drop" aria-label={t.form.photo} aria-busy={identifying}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL, nothing to optimise */}
          {photoB64 && <img className="drop-preview" src={`data:image/jpeg;base64,${photoB64}`} alt="" />}
          <div className="drop-body">
            <span aria-live="polite">{identifying ? t.form.identifying : t.form.photo}</span>
            {/* `capture` opens the back camera straight away on a phone; a computer ignores it, so the button is hidden there. */}
            <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={onPicked} />
            <input ref={library} type="file" accept="image/*" hidden onChange={onPicked} />
            <div className="drop-actions">
              <button type="button" className="btn camera-only" disabled={identifying} onClick={() => camera.current?.click()}>{t.form.photoTake}</button>
              <button type="button" className="btn btn-quiet" disabled={identifying} onClick={() => library.current?.click()}>{t.form.photoPick}</button>
            </div>
            {identifyMsg && <span className="small muted" style={{ fontWeight: 400 }}>{identifyMsg}</span>}
          </div>
        </section>
      )}
      {!ai.canIdentify && !ai.canEnrich && (
        <p className="note"><Link href="/settings" className="link">{t.form.needKeys}</Link> {t.form.needKeysTail}</p>
      )}
      <form action={action} className="form">
        <WineFields form={form} set={set} producerSlot={
          <>
            <label><span>{t.form.producer}</span>
              <input name="producer" className="field" value={form.producer} required autoComplete="off" onChange={(e) => onSearch(e.target.value)} />
            </label>
            {suggestions.length > 0 && (
              <div className="suggest">
                {suggestions.map((s) => (
                  <button type="button" key={s.lwin} onClick={() => pick(s)}>
                    {s.displayName ?? s.producer} {s.region ? `· ${s.region}` : ""}
                  </button>
                ))}
              </div>
            )}
          </>
        } />
        {ai.canEnrich && (
          <button type="button" className="btn btn-quiet" onClick={onEnrich} disabled={enriching} style={{ justifySelf: "start" }}>
            {enriching ? t.form.enriching : t.form.enrich}
          </button>
        )}
        {enrichMsg && <p className="note">{enrichMsg}</p>}
        <input type="hidden" name="lwinCode" value={lwinCode} />
        <input type="hidden" name="imageB64" value={photoB64} />
        <input type="hidden" name="imageMime" value="image/jpeg" />
        <input type="hidden" name="imageUrl" value={imageUrl} />
        <input type="hidden" name="drinkFrom" value={drinkFrom} />
        <input type="hidden" name="drinkTo" value={drinkTo} />
        <input type="hidden" name="marketPriceEur" value={marketPriceEur} />
        <PurchaseFields form={form} set={set} />
        {state?.error && <p className="form-error" role="alert">{fail(state.error)}</p>}
        <div className="form-actions">
          <Link href="/cellar" className="link">{t.form.cancel}</Link>
          <button className="btn" disabled={pending}>{pending ? "…" : t.form.add}</button>
        </div>
      </form>
    </div>
  );
}
