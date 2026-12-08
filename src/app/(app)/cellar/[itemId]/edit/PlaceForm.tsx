"use client";

import { useState } from "react";
import { placeBottlesAction } from "@/cave/actions";
import { useT } from "@/i18n/client";

// Rack → compartment → how many. The compartment list follows the chosen rack.
export function PlaceForm({ cellarItemId, units, max }: { cellarItemId: string; units: { id: string; name: string; compartments: string[] }[]; max: number }) {
  const t = useT();
  const [unitId, setUnitId] = useState(units[0].id);
  const unit = units.find((u) => u.id === unitId) ?? units[0];
  return (
    <form action={placeBottlesAction} className="inline">
      <input type="hidden" name="cellarItemId" value={cellarItemId} />
      <label className="select"><span className="sr">{t.nav.racks}</span>
        <select name="unitId" value={unitId} onChange={(e) => setUnitId(e.target.value)} required>
          {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </label>
      <label className="select"><span className="sr">{t.racks.close}</span>
        <select name="compartment" required key={unit.id}>
          {unit.compartments.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
      <input name="quantity" type="number" min={1} max={max} defaultValue={1} className="field qty" aria-label={t.form.quantity} />
      <button className="btn btn-sm">{t.racks.store}</button>
    </form>
  );
}
