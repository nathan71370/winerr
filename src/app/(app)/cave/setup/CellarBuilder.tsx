"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition, type CSSProperties } from "react";
import { moveUnitAction, deleteUnitAction } from "@/cave/actions";
import { extent } from "@/cave/iso";
import { CubeForm, type CubeRow } from "./CubeForm";
import { useT } from "@/i18n/client";

const DRAG_THRESHOLD = 8; // px of travel before a press becomes a drag

export function CellarBuilder({ units: saved }: { units: CubeRow[] }) {
  const t = useT();
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ gridX: number; gridY: number } | null>(null);
  // A moved rack shows at its new cell right away, before the server answers.
  const [units, applyMove] = useOptimistic(saved, (state, m: { id: string; x: number; y: number }) =>
    state.map((u) => (u.id === m.id ? { ...u, gridX: m.x, gridY: m.y } : u)));
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const editorRef = useRef<HTMLElement>(null);

  // On phones the editor sits below the grid: bring it into view on selection.
  useEffect(() => {
    if ((selected || adding) && window.matchMedia("(max-width: 760px)").matches) {
      editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [selected, adding]);

  // The grid is the racks' bounding box plus one spare ring, so a rack can be
  // added on any side. Only relative positions count: empty rows and columns
  // around the racks are never kept (the lowest rack is always on the floor).
  const box = extent(units);
  const ring = units.length ? 1 : 0;
  const x0 = box.minX - ring, y0 = box.minY - ring;
  const cols = box.maxX - box.minX + 1 + 2 * ring;
  const levels = box.maxY - box.minY + 1 + 2 * ring;
  const at = (x: number, y: number) => units.find((u) => u.gridX === x && u.gridY === y);

  function move(id: string, x: number, y: number) {
    startTransition(async () => {
      applyMove({ id, x, y });
      await moveUnitAction(id, x, y);
    });
  }

  function tapEmpty(x: number, y: number) {
    if (movingId) {
      const id = movingId;
      setMovingId(null);
      move(id, x, y);
      return;
    }
    setAdding({ gridX: x, gridY: y });
    setSelected(null);
  }

  const selectedUnit = units.find((u) => u.id === selected) ?? null;

  return (
    <div className="builder" style={{ "--cols": cols } as CSSProperties}>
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
            const y = y0 + levels - 1 - rowFromTop;
            return Array.from({ length: cols }).map((__, col) => {
              const x = x0 + col;
              const u = at(x, y);
              if (u) {
                return (
                  <RackCell
                    key={u.id} unit={u} selected={selected === u.id} moving={movingId === u.id}
                    label={t.racks.unitLabel(u.name, u.kind, u.cols, u.rows)}
                    onSelect={() => { setSelected(u.id); setAdding(null); setMovingId(null); }}
                    onHover={(c) => setDragOver(c ? `${c.x},${c.y}` : null)}
                    onDrop={(c) => { setSelected(null); setMovingId(null); move(u.id, c.x, c.y); }}
                  />
                );
              }
              return (
                <div
                  key={`${x}-${y}`} className="cell cell-free" role="button" tabIndex={0}
                  data-free="true" data-x={x} data-y={y}
                  data-target={!!movingId || dragOver === `${x},${y}`} data-adding={!!adding && adding.gridX === x && adding.gridY === y}
                  onClick={() => tapEmpty(x, y)}
                  aria-label={movingId ? t.racks.moveTo(col + 1, y - y0 + 1) : t.racks.addAt(col + 1, y - y0 + 1)}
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

      <aside ref={editorRef} className="surface-block" style={{ scrollMarginTop: 16, display: "grid", gap: 12 }}>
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

type Cell = { x: number; y: number };

function freeCellUnder(clientX: number, clientY: number): Cell | null {
  const el = document.elementsFromPoint(clientX, clientY).find((n) => n instanceof HTMLElement && n.dataset.free === "true") as HTMLElement | undefined;
  return el ? { x: Number(el.dataset.x), y: Number(el.dataset.y) } : null;
}

// A placed rack. Dragging uses pointer events, because HTML5 drag-and-drop
// never fires on touch screens: press, slide past a small threshold, release
// over a free cell. A press that doesn't travel is a plain tap (select).
function RackCell({ unit, selected, moving, label, onSelect, onHover, onDrop }: {
  unit: CubeRow; selected: boolean; moving: boolean; label: string;
  onSelect: () => void; onHover: (cell: Cell | null) => void; onDrop: (cell: Cell) => void;
}) {
  const press = useRef<{ startX: number; startY: number; active: boolean } | null>(null);
  const justDragged = useRef(false);
  const [offset, setOffset] = useState<{ dx: number; dy: number } | null>(null);

  function end() {
    press.current = null;
    setOffset(null);
    onHover(null);
  }

  return (
    <div
      className="cell cell-unit" role="button" tabIndex={0} aria-label={label}
      data-selected={selected} data-moving={moving} data-dragging={!!offset}
      style={offset ? { transform: `translate(${offset.dx}px, ${offset.dy}px) scale(1.06)` } : undefined}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        press.current = { startX: e.clientX, startY: e.clientY, active: false };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const p = press.current;
        if (!p) return;
        const dx = e.clientX - p.startX, dy = e.clientY - p.startY;
        if (!p.active && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        p.active = true;
        setOffset({ dx, dy });
        onHover(freeCellUnder(e.clientX, e.clientY));
      }}
      onPointerUp={(e) => {
        const wasDrag = press.current?.active;
        end();
        if (!wasDrag) return; // a plain tap: the click that follows selects the rack
        justDragged.current = true; // …but after a drag, swallow that click
        setTimeout(() => { justDragged.current = false; }, 0);
        const target = freeCellUnder(e.clientX, e.clientY);
        if (target) onDrop(target);
      }}
      onPointerCancel={end}
      onClick={() => { if (!justDragged.current) onSelect(); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(); } }}
    >
      <CubeIcon kind={unit.kind} />
      <span>{unit.name}</span>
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
