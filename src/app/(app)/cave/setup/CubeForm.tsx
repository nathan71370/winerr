"use client";

import { useActionState, useEffect, useState } from "react";
import { createUnitAction, updateUnitAction } from "@/cave/actions";
import { useT } from "@/i18n/client";

export type CubeRow = { id: string; name: string; kind: "grid" | "diamond"; cols: number | null; rows: number | null; gridX: number; gridY: number };

// Add mode: pass gridX/gridY (the target cell). Edit mode: pass unit.
export function CubeForm({ unit, gridX, gridY, onSuccess }: { unit?: CubeRow; gridX?: number; gridY?: number; onSuccess?: () => void }) {
  const t = useT();
  const action = unit ? updateUnitAction : createUnitAction;
  const [state, formAction] = useActionState(action, null as { error?: string; ok?: boolean } | null);
  const [kind, setKind] = useState<"grid" | "diamond">(unit?.kind ?? "grid");

  useEffect(() => { if (state?.ok) onSuccess?.(); }, [state, onSuccess]);

  return (
    <form action={formAction} className="form" style={{ gap: 12 }}>
      {unit && <input type="hidden" name="unitId" value={unit.id} />}
      <input type="hidden" name="gridX" value={unit ? unit.gridX : gridX ?? 0} />
      <input type="hidden" name="gridY" value={unit ? unit.gridY : gridY ?? 0} />

      <input name="name" className="field" style={{ background: "var(--paper)" }} defaultValue={unit?.name ?? ""} placeholder={t.racks.name} aria-label={t.racks.name} required />

      <div className="seg">
        <label><input type="radio" name="kind" value="grid" checked={kind === "grid"} onChange={() => setKind("grid")} />{t.racks.grid}</label>
        <label><input type="radio" name="kind" value="diamond" checked={kind === "diamond"} onChange={() => setKind("diamond")} />{t.racks.diamond}</label>
      </div>

      <div className="inline">
        <input name="cols" type="number" min={1} max={20} defaultValue={unit?.cols ?? 4} className="field qty" style={{ background: "var(--paper)" }} aria-label={t.racks.cols} />
        <span className="muted">×</span>
        <input name="rows" type="number" min={1} max={20} defaultValue={unit?.rows ?? 4} className="field qty" style={{ background: "var(--paper)" }} aria-label={t.racks.rows} />
        <span className="small muted">{kind === "diamond" ? t.racks.diamondDims : t.racks.gridDims}</span>
      </div>

      {state?.error && <p className="form-error" role="alert">{t.errors[state.error] ?? state.error}</p>}
      <button className="btn">{unit ? t.form.saveEdit : t.racks.addUnit}</button>
    </form>
  );
}
