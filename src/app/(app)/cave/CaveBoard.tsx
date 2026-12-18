"use client";

import { useState } from "react";
import { Select } from "@azrodorza/inkrr/react";
import { projectUnit, boardSize, extent, compartmentPolygon, pointsAttr, CUBE, DEPTH_X, DEPTH_Y } from "@/cave/iso";
import { compartmentKeys, type Unit } from "@/cave/compartments";
import { compartmentId, groupContents, type ContentRow } from "@/cave/group";
import { placeBottlesAction, unplaceAction } from "@/cave/actions";
import { useT } from "@/i18n/client";

export type BoardUnit = { id: string; name: string; kind: "grid" | "diamond"; cols: number | null; rows: number | null; gridX: number; gridY: number };
export type TrayItem = { itemId: string; producer: string; cuvee: string | null; vintage: number | null; color: string | null; unplaced: number };

// Bottle fills are the wines' own colours (content), from globals.css.
const wineFill = (color: string | null) => (color ? `var(--wine-${color})` : "var(--muted)");
const wineInk = (color: string | null) => (color ? `var(--on-wine-${color})` : "var(--paper)");

export function CaveBoard({
  units, contents, tray, highlight, locate,
}: {
  units: BoardUnit[];
  contents: ContentRow[];
  tray: TrayItem[];
  highlight: string[];       // compartment ids to pulse (locate mode)
  locate: { wineLabel: string } | null;
}) {
  const t = useT();
  const [selected, setSelected] = useState<string | null>(null); // "unitId:compartment"
  const grouped = groupContents(contents);
  const highlightIds = new Set(highlight);
  const box = extent(units);
  const rows = box.maxY - box.minY + 1;
  const { width, height } = boardSize(units);

  const wineLabel = (r: ContentRow) => `${r.producer}${r.cuvee ? ` ${r.cuvee}` : ""}${r.vintage ? ` ${r.vintage}` : ""}`;
  const selectedRows = selected ? grouped.get(selected) ?? [] : [];
  const selectedUnitId = selected ? selected.split(":")[0] : null;
  const selectedCompartment = selected ? selected.slice(selected.indexOf(":") + 1) : null;

  return (
    <>
      {locate && (
        <div className="banner">
          {locate.wineLabel}
          <span>{t.racks.located(highlight.length)}</span>
        </div>
      )}

      {/* Scales down to fit the screen, but never below 80 % — past that the
          compartments get too small to tap and the board scrolls instead. */}
      <div className="board">
        <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} style={{ minWidth: Math.round(width * 0.8) }}>
          {units.map((u) => {
            const origin = projectUnit(u.gridX - box.minX, u.gridY - box.minY, rows);
            const unit: Unit = { kind: u.kind, cols: u.cols, rows: u.rows };
            const keys = compartmentKeys(unit);
            // depth extrusion (top + right faces)
            const top = pointsAttr([{ x: origin.x, y: origin.y }, { x: origin.x + DEPTH_X, y: origin.y - DEPTH_Y }, { x: origin.x + CUBE + DEPTH_X, y: origin.y - DEPTH_Y }, { x: origin.x + CUBE, y: origin.y }]);
            const right = pointsAttr([{ x: origin.x + CUBE, y: origin.y }, { x: origin.x + CUBE + DEPTH_X, y: origin.y - DEPTH_Y }, { x: origin.x + CUBE + DEPTH_X, y: origin.y + CUBE - DEPTH_Y }, { x: origin.x + CUBE, y: origin.y + CUBE }]);
            return (
              <g key={u.id}>
                <polygon points={top} className="face-top" />
                <polygon points={right} className="face-side" />
                <rect x={origin.x} y={origin.y} width={CUBE} height={CUBE} className="face" />
                {keys.map((key) => {
                  const id = compartmentId(u.id, key);
                  const poly = compartmentPolygon(unit, key, origin);
                  const bottles = grouped.get(id) ?? [];
                  const count = bottles.reduce((s, b) => s + b.quantity, 0);
                  const glow = highlightIds.has(id);
                  const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
                  const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
                  return (
                    <g
                      key={id} className="slot" role="button" tabIndex={0}
                      data-selected={selected === id} data-dim={highlightIds.size > 0 && !glow}
                      aria-label={t.racks.compartment(u.name, key, count)}
                      onClick={() => setSelected(id)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(id); } }}
                    >
                      <polygon points={pointsAttr(poly)} className={glow ? "glow" : undefined}
                        fill={count > 0 ? wineFill(bottles[0].color) : "transparent"} />
                      {count > 0 && !glow && (
                        <text x={cx} y={cy + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill={wineInk(bottles[0].color)}>{count}</text>
                      )}
                    </g>
                  );
                })}
                <text x={origin.x + CUBE / 2} y={origin.y + CUBE + 14} textAnchor="middle" className="unit-name">{u.name}</text>
              </g>
            );
          })}
        </svg>
      </div>

      {selected && (
        <CompartmentPanel
          unitName={units.find((u) => u.id === selectedUnitId)?.name ?? "?"}
          compartment={selectedCompartment ?? ""}
          unitId={selectedUnitId ?? ""}
          rows={selectedRows}
          tray={tray}
          onClose={() => setSelected(null)}
          label={wineLabel}
        />
      )}

      <section className="surface-block" style={{ display: "grid", gap: 10 }}>
        <h3 style={{ margin: 0 }}>{t.racks.toStore(tray.reduce((s, x) => s + x.unplaced, 0))}</h3>
        {tray.length === 0 ? <p className="small muted">{t.racks.allStored}</p> : (
          <div className="tray">
            {tray.map((x) => (
              <span key={x.itemId} className="fact">
                <span className="dot" data-color={x.color ?? undefined} style={{ width: 10, height: 10, borderRadius: "50%" }} />
                {x.producer}{x.cuvee ? ` ${x.cuvee}` : ""}{x.vintage ? ` ${x.vintage}` : ""} <b className="num">×{x.unplaced}</b>
              </span>
            ))}
          </div>
        )}
        <p className="small muted">{t.racks.hint}</p>
      </section>
    </>
  );
}

function CompartmentPanel({
  unitName, compartment, unitId, rows, tray, onClose, label,
}: {
  unitName: string; compartment: string; unitId: string;
  rows: ContentRow[]; tray: TrayItem[]; onClose: () => void; label: (r: ContentRow) => string;
}) {
  const t = useT();
  const placeable = tray.filter((x) => x.unplaced > 0);
  // The wine to put here: the first of the list until one is picked, and again once the picked one is all placed.
  const [picked, setPicked] = useState("");
  const wine = placeable.some((x) => x.itemId === picked) ? picked : placeable[0]?.itemId ?? "";
  return (
    <>
      {/* phones only (CSS): dims the board behind the bottom sheet, tap to close */}
      <button type="button" className="panel-scrim" onClick={onClose} aria-label={t.racks.close} />
      <section className="surface-block panel" role="dialog" aria-label={`${unitName} · ${compartment}`} style={{ display: "grid", gap: 12 }}>
        <div className="row-between">
          <h3 style={{ margin: 0, fontSize: 18 }}>{unitName} · {compartment}</h3>
          <button type="button" onClick={onClose} className="link">{t.racks.close}</button>
        </div>

        {rows.length === 0 ? <p className="small muted">{t.racks.emptyCompartment}</p> : (
          <ul className="owns" style={{ margin: 0 }}>
            {rows.map((r) => (
              <li key={r.itemId} className="row-between">
                <span>{label(r)} <b className="num">×{r.quantity}</b></span>
                <form action={unplaceAction}>
                  <input type="hidden" name="placementId" value={r.placementId} />
                  <button className="link">{t.racks.takeOut}</button>
                </form>
              </li>
            ))}
          </ul>
        )}

        {placeable.length > 0 && (
          <form action={placeBottlesAction} className="inline">
            <input type="hidden" name="unitId" value={unitId} />
            <input type="hidden" name="compartment" value={compartment} />
            <label style={{ flex: "1 1 200px", minWidth: 0 }}>
              <span className="sr">{t.nav.list}</span>
              <Select name="cellarItemId" value={wine} onChange={setPicked} options={placeable.map((x) => ({ value: x.itemId, label: `${x.producer}${x.cuvee ? ` ${x.cuvee}` : ""}${x.vintage ? ` ${x.vintage}` : ""} (×${x.unplaced})` }))} />
            </label>
            <input name="quantity" type="number" min={1} defaultValue={1} className="field qty" aria-label={t.form.quantity} />
            <button className="btn btn-sm">{t.racks.putHere}</button>
          </form>
        )}
      </section>
    </>
  );
}
