import { requireUserId } from "@/auth/require-user";
import { listUnits } from "@/cave/queries";
import { CellarBuilder } from "./CellarBuilder";
import type { CubeRow } from "./CubeForm";

export default async function CaveSetupPage() {
  const userId = await requireUserId();
  const units = await listUnits(userId);
  const rows: CubeRow[] = units.map((u) => ({ id: u.id, name: u.name, kind: u.kind, cols: u.cols, rows: u.rows, gridX: u.gridX, gridY: u.gridY }));

  return (
    <main className="page" style={{ maxWidth: 960 }}>
      <header className="page-header" style={{ marginBottom: "var(--s-5)" }}>
        <h1 style={{ fontSize: "var(--t-h1)" }}>Configurer ma cave</h1>
        <div className="page-links">
          <a href="/cave">← Vue 3D</a>
          <a href="/cellar" className="desktop-only">Liste</a>
        </div>
      </header>
      <CellarBuilder units={rows} />
    </main>
  );
}
