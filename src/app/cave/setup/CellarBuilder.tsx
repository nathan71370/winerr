"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { moveUnitAction, deleteUnitAction } from "@/cave/actions";
import { CubeForm, type CubeRow } from "./CubeForm";


export function CellarBuilder({ units }: { units: CubeRow[] }) {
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
    if ((selected || adding) && window.matchMedia("(max-width: 720px)").matches) {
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
      <div style={{ overflow: "auto", background: "var(--cream-deep)", border: "1px solid var(--line)", borderRadius: "var(--radius)", padding: "var(--s-4)" }}>
        {movingId && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--s-2)", marginBottom: "var(--s-3)", padding: "var(--s-2) var(--s-3)", background: "var(--ink)", color: "var(--cream)", borderRadius: "var(--radius-sm)", fontSize: "var(--t-small)" }}>
            Touche une case « + » pour y déplacer le cube.
            <button onClick={() => setMovingId(null)} className="tap" style={{ background: "none", border: "none", color: "var(--accent)", cursor: "pointer", fontSize: "var(--t-small)" }}>Annuler</button>
          </div>
        )}
        <div className="builder-grid" style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, var(--cell))`, gap: "var(--cell-gap)", justifyContent: "start" }}>
          {/* render top level first (highest gridY), floor last */}
          {Array.from({ length: levels }).flatMap((_, rowFromTop) => {
            const y = levels - 1 - rowFromTop;
            return Array.from({ length: cols }).map((__, x) => {
              const u = at(x, y);
              if (u) {
                return (
                  <div
                    key={`${x}-${y}`}
                    draggable
                    onDragStart={() => setDragId(u.id)}
                    onDragEnd={() => setDragId(null)}
                    onClick={() => { setSelected(u.id); setAdding(null); setMovingId(null); }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(u.id); setAdding(null); } }}
                    aria-label={`${u.name}, ${u.kind === "diamond" ? "losange" : "grille"} ${u.cols}×${u.rows}`}
                    style={{ height: "var(--cell)", opacity: movingId === u.id ? 0.45 : 1, border: `2px solid ${selected === u.id ? "var(--accent)" : "var(--line)"}`, borderRadius: 8, background: "var(--card)", cursor: "grab", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", boxShadow: selected === u.id ? "0 0 0 3px rgba(216,91,61,.25)" : "none" }}
                  >
                    <CubeIcon kind={u.kind} />
                    <span style={{ position: "absolute", bottom: 3, left: 0, right: 0, textAlign: "center", fontSize: 9, color: "var(--ink-mute)" }}>{u.name}</span>
                  </div>
                );
              }
              return (
                <div
                  key={`${x}-${y}`}
                  onClick={() => tapEmpty(x, y)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => drop(x, y)}
                  role="button"
                  tabIndex={0}
                  aria-label={movingId ? `Déplacer le cube en colonne ${x + 1}, niveau ${y + 1}` : `Ajouter un cube en colonne ${x + 1}, niveau ${y + 1}`}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tapEmpty(x, y); } }}
                  style={{ height: "var(--cell)", border: `2px dashed ${movingId ? "var(--accent)" : "var(--line)"}`, borderRadius: 8, background: adding && adding.gridX === x && adding.gridY === y ? "var(--cream)" : "transparent", color: "var(--ink-mute)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}
                >
                  +
                </div>
              );
            });
          })}
        </div>
        <p style={{ fontSize: "var(--t-meta)", color: "var(--ink-mute)", marginTop: "var(--s-3)" }}>
          Touche une case « + » pour poser un cube. Pour déplacer / empiler un cube : glisse-le, ou sélectionne-le puis « Déplacer ». La rangée du bas est posée par terre.
        </p>
      </div>

      <aside ref={editorRef} style={{ scrollMarginTop: "var(--s-4)", background: "var(--card)", border: "1px solid var(--line)", borderRadius: "var(--radius)", padding: "var(--s-4)" }}>
        {adding ? (
          <>
            <h3 style={{ fontSize: "var(--t-h3)", marginBottom: "var(--s-3)" }}>Nouveau cube</h3>
            <CubeForm key={`add-${adding.gridX}-${adding.gridY}`} gridX={adding.gridX} gridY={adding.gridY} onSuccess={() => setAdding(null)} />
            <button onClick={() => setAdding(null)} style={ghostBtn}>Annuler</button>
          </>
        ) : selectedUnit ? (
          <>
            <h3 style={{ fontSize: "var(--t-h3)", marginBottom: "var(--s-3)" }}>{selectedUnit.name}</h3>
            <CubeForm key={selectedUnit.id} unit={selectedUnit} onSuccess={() => setSelected(null)} />
            <button onClick={() => { setMovingId(selectedUnit.id); setSelected(null); }} style={ghostBtn}>Déplacer ce cube</button>
            <form action={deleteUnitAction} style={{ marginTop: "var(--s-3)" }}>
              <input type="hidden" name="unitId" value={selectedUnit.id} />
              <button style={{ ...ghostBtn, color: "var(--warn)", borderColor: "var(--line)" }}>Supprimer (les bouteilles reviennent « à ranger »)</button>
            </form>
          </>
        ) : (
          <p style={{ fontSize: "var(--t-small)", color: "var(--ink-mute)" }}>Sélectionne un cube pour l’éditer, ou clique une case « + » pour en ajouter un.</p>
        )}
      </aside>
    </div>
  );
}

function CubeIcon({ kind }: { kind: "grid" | "diamond" }) {
  if (kind === "diamond") {
    return (
      <svg viewBox="0 0 40 40" width={44} height={44} aria-hidden>
        <rect x="4" y="4" width="32" height="32" fill="#e7dcc6" stroke="#b79a6a" strokeWidth={1.5} />
        <line x1="20" y1="4" x2="20" y2="36" stroke="#c9b896" strokeWidth={1} />
        <line x1="4" y1="20" x2="36" y2="20" stroke="#c9b896" strokeWidth={1} />
        <path d="M4 4 L20 20 L4 36 M36 4 L20 20 L36 36" stroke="#a6784a" strokeWidth={1.5} fill="none" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" width={44} height={44} aria-hidden>
      <rect x="4" y="4" width="32" height="32" fill="#e7dcc6" stroke="#b79a6a" strokeWidth={1.5} />
      <line x1="15" y1="4" x2="15" y2="36" stroke="#c9b896" strokeWidth={1} />
      <line x1="26" y1="4" x2="26" y2="36" stroke="#c9b896" strokeWidth={1} />
      <line x1="4" y1="15" x2="36" y2="15" stroke="#c9b896" strokeWidth={1} />
      <line x1="4" y1="26" x2="36" y2="26" stroke="#c9b896" strokeWidth={1} />
    </svg>
  );
}

const ghostBtn: React.CSSProperties = { width: "100%", minHeight: 40, marginTop: "var(--s-3)", background: "none", border: "1px solid var(--line)", borderRadius: "var(--radius-pill)", padding: "var(--s-2)", fontSize: "var(--t-small)", color: "var(--ink-soft)", cursor: "pointer" };
