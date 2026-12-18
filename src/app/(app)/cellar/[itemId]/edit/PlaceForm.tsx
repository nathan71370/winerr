"use client";

import { useState } from "react";
import { Select } from "@azrodorza/inkrr/react";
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
      <label><span className="sr">{t.nav.racks}</span>
        <Select name="unitId" value={unit.id} onChange={setUnitId} options={units.map((u) => ({ value: u.id, label: u.name }))} />
      </label>
      <label><span className="sr">{t.racks.close}</span>
        {/* Keyed by the rack: another rack starts again on its first compartment. */}
        <Select name="compartment" key={unit.id} defaultValue={unit.compartments[0] ?? ""} options={unit.compartments.map((c) => ({ value: c, label: c }))} />
      </label>
      <input name="quantity" type="number" min={1} max={max} defaultValue={1} className="field qty" aria-label={t.form.quantity} />
      <button className="btn btn-sm">{t.racks.store}</button>
    </form>
  );
}
