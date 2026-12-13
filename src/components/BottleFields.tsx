"use client";

import { DateField } from "@azrodorza/inkrr/react";
import { useLang, useT } from "@/i18n/client";

export type BottleForm = {
  producer: string; cuvee: string; vintage: string; region: string; country: string; color: string; grapes: string;
  quantity: string; volumeMl: string; purchasePrice: string; purchaseDate: string;
};
const SIZES = [375, 750, 1500, 3000];

/** The fields shared by "add" and "edit". `producerSlot` replaces the producer input (the add form has search-as-you-type). */
export function WineFields({ form, set, producerSlot }: { form: BottleForm; set: (k: keyof BottleForm, v: string) => void; producerSlot?: React.ReactNode }) {
  const t = useT();
  return (
    <>
      {producerSlot ?? (
        <label><span>{t.form.producer}</span>
          <input name="producer" className="field" value={form.producer} required onChange={(e) => set("producer", e.target.value)} />
        </label>
      )}
      <div className="form-row">
        <label><span>{t.form.cuvee}</span>
          <input name="cuvee" className="field" value={form.cuvee} onChange={(e) => set("cuvee", e.target.value)} />
        </label>
        <label><span>{t.form.vintage}</span>
          <input name="vintage" className="field" value={form.vintage} inputMode="numeric" onChange={(e) => set("vintage", e.target.value)} />
        </label>
      </div>
      <fieldset>
        <legend>{t.form.color}</legend>
        <div className="seg">
          {Object.keys(t.colors).map((c) => (
            <label key={c}><input type="radio" name="color" value={c} checked={form.color === c} onChange={() => set("color", c)} />{t.colors[c]}</label>
          ))}
        </div>
      </fieldset>
      <div className="form-row">
        <label><span>{t.form.region}</span>
          <input name="region" className="field" value={form.region} onChange={(e) => set("region", e.target.value)} />
        </label>
        <label><span>{t.form.country}</span>
          <input name="country" className="field" value={form.country} onChange={(e) => set("country", e.target.value)} />
        </label>
      </div>
      <label><span>{t.form.grapes}</span>
        <input name="grapes" className="field" value={form.grapes} onChange={(e) => set("grapes", e.target.value)} />
      </label>
    </>
  );
}

export function PurchaseFields({ form, set, withDate }: { form: BottleForm; set: (k: keyof BottleForm, v: string) => void; withDate?: boolean }) {
  const t = useT();
  const lang = useLang();
  const sizes = SIZES.includes(Number(form.volumeMl)) ? SIZES : [...SIZES, Number(form.volumeMl)].sort((a, b) => a - b);
  return (
    <>
      <div className="form-row3">
        <label><span>{t.form.quantity}</span>
          <input name="quantity" className="field" value={form.quantity} inputMode="numeric" onChange={(e) => set("quantity", e.target.value)} />
        </label>
        <label className="select"><span>{t.form.size}</span>
          <select name="volumeMl" value={form.volumeMl} onChange={(e) => set("volumeMl", e.target.value)}>
            {sizes.map((ml) => <option key={ml} value={ml}>{t.sizes[ml] ?? t.size(ml)}</option>)}
          </select>
        </label>
        <label><span>{t.form.price}</span>
          <input name="purchasePrice" className="field" value={form.purchasePrice} inputMode="decimal" onChange={(e) => set("purchasePrice", e.target.value)} />
        </label>
      </div>
      {withDate ? (
        <label><span>{t.form.date}</span>
          <DateField name="purchaseDate" value={form.purchaseDate} onChange={(iso) => set("purchaseDate", iso)} lang={lang} />
        </label>
      ) : <p className="small muted">{t.form.dateAuto}</p>}
    </>
  );
}
