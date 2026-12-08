"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { moveUnitAction, deleteUnitAction } from "@/cave/actions";
import { CubeForm, type CubeRow } from "./CubeForm";
import { useT } from "@/i18n/client";


export function CellarBuilder({ units }: { units: CubeRow[] }) {
  const t = useT();
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ gridX: number; gridY: number } | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  // Tap-to-move: HTML5 drag-and-drop doesn't exist on touch screens, so a
  // selected cube can also be moved by tapping "Déplacer" then an empty cell.
  const [movingId, setMovingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const editorRef = useRef<HTMLElement>(null);

  // On phones the editor sits below the grid: bring it into view on selection.
  useEffect(() => {
    if ((selected || adding) && window.matchMedia("(max-width: 760px)").matches) {
      editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [selected, adding]);

  const maxX = units.length ? Math.max(...units.map((u) => u.gridX)) : 0;
  const maxY = units.length ? Math.max(...units.map((u) => u.gridY)) : 0;
  const cols = maxX + 2;               // one spare column
  const levels = maxY + 2;             // one spare level
  const at = (x: number, y: number) => units.find((u) => u.gridX === x && u.gridY === y);

  function drop(x: number, y: number) {
    if (!dragId || at(x, y)) return;
    const id = dragId;
    setDragId(null);
    startTransition(() => { moveUnitAction(id, x, y); });
  }

  function tapEmpty(x: number, y: number) {
    if (movingId) {
      const id = movingId;
      setMovingId(null);
      startTransition(() => { moveUnitAction(id, x, y); });
      return;
    }
    setAdding({ gridX: x, gridY: y });
    setSelected(null);
  }

  const selectedUnit = units.find((u) => u.id === selected) ?? null;

  return (
    <div className="builder">
      <div className="builder-board">
        {movingId && (
          <div className="banner">
            {t.racks.moveBanner}
            <button type="button" onClick={() => setMovingId(null)}>{t.form.cancel}</button>
          </div>
        )}
        <div className="builder-grid" style={{ gridTemplateColumns: `repeat(${cols}, var(--cell))` }}>
          {/* render top level first (highest gridY), floor last */}
          {Array.from({ length: levels }).flatMap((_, rowFromTop) => {
            const y = levels - 1 - rowFromTop;
            return Array.from({ length: cols }).map((__, x) => {
              const u = at(x, y);
              if (u) {
                return (
                  <div
                    key={`${x}-${y}`} className="cell cell-unit" draggable role="button" tabIndex={0}
                    data-selected={selected === u.id} data-moving={movingId === u.id}
                    onDragStart={() => setDragId(u.id)}
                    onDragEnd={() => setDragId(null)}
                    onClick={() => { setSelected(u.id); setAdding(null); setMovingId(null); }}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(u.id); setAdding(null); } }}
                    aria-label={t.racks.unitLabel(u.name, u.kind, u.cols, u.rows)}
                  >
                    <CubeIcon kind={u.kind} />
                    <span>{u.name}</span>
                  </div>
                );
              }
              return (
                <div
                  key={`${x}-${y}`} className="cell cell-free" role="button" tabIndex={0}
                  data-target={!!movingId} data-adding={!!adding && adding.gridX === x && adding.gridY === y}
                  onClick={() => tapEmpty(x, y)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => drop(x, y)}
                  aria-label={movingId ? t.racks.moveTo(x + 1, y + 1) : t.racks.addAt(x + 1, y + 1)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tapEmpty(x, y); } }}
                >
                  +
                </div>
              );
            });
          })}
        </div>
        <p className="small muted">{t.racks.builderHint}</p>
      </div>

      <aside ref={editorRef} className="block" style={{ scrollMarginTop: 16, display: "grid", gap: 12 }}>
        {adding ? (
          <>
            <h3 style={{ margin: 0, fontSize: 18 }}>{t.racks.newUnit}</h3>
            <CubeForm key={`add-${adding.gridX}-${adding.gridY}`} gridX={adding.gridX} gridY={adding.gridY} onSuccess={() => setAdding(null)} />
            <button type="button" onClick={() => setAdding(null)} className="link">{t.form.cancel}</button>
          </>
        ) : selectedUnit ? (
          <>
            <h3 style={{ margin: 0, fontSize: 18 }}>{selectedUnit.name}</h3>
            <CubeForm key={selectedUnit.id} unit={selectedUnit} onSuccess={() => setSelected(null)} />
            <button type="button" onClick={() => { setMovingId(selectedUnit.id); setSelected(null); }} className="btn btn-quiet">{t.racks.move}</button>
            <form action={deleteUnitAction} style={{ display: "grid", gap: 4 }}>
              <input type="hidden" name="unitId" value={selectedUnit.id} />
              <button className="link danger" style={{ justifySelf: "start" }}>{t.racks.deleteUnit}</button>
              <span className="small muted">{t.racks.deleteHint}</span>
            </form>
          </>
        ) : (
          <p className="small muted">{t.racks.pick}</p>
        )}
      </aside>
    </div>
  );
}

function CubeIcon({ kind }: { kind: "grid" | "diamond" }) {
  return (
    <svg viewBox="0 0 40 40" width={44} height={44} strokeWidth={1.4} aria-hidden>
      <rect x="4" y="4" width="32" height="32" rx="2" />
      {kind === "diamond"
        ? <path d="M4 4 L20 20 L4 36 M36 4 L20 20 L36 36 M20 4v32 M4 20h32" />
        : <path d="M15 4v32 M26 4v32 M4 15h32 M4 26h32" />}
    </svg>
  );
}
