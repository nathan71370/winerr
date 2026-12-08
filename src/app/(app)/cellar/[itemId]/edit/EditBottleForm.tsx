"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { updateBottleAction } from "@/cellar/actions";
import { useT } from "@/i18n/client";
import { WineFields, PurchaseFields, type BottleForm } from "@/components/BottleFields";

export function EditBottleForm({ itemId, wineId, initial }: { itemId: string; wineId: string; initial: BottleForm }) {
  const t = useT();
  const [state, action, pending] = useActionState(updateBottleAction, null);
  const [form, setForm] = useState(initial);
  const set = (k: keyof BottleForm, v: string) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <form action={action} className="form">
      <input type="hidden" name="itemId" value={itemId} />
      <WineFields form={form} set={set} />
      <PurchaseFields form={form} set={set} withDate />
      {state?.error && <p className="form-error" role="alert">{t.errors[state.error] ?? state.error}</p>}
      <div className="form-actions">
        <Link href={`/wine/${wineId}`} className="link">{t.form.cancel}</Link>
        <button className="btn" disabled={pending}>{pending ? "…" : t.form.saveEdit}</button>
      </div>
    </form>
  );
}
