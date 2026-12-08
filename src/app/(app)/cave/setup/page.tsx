import Link from "next/link";
import { requireUserId } from "@/auth/require-user";
import { listUnits } from "@/cave/queries";
import { getT } from "@/i18n/server";
import { TopTools } from "@/components/TopTools";
import { CellarBuilder } from "./CellarBuilder";
import type { CubeRow } from "./CubeForm";

export default async function CaveSetupPage() {
  const userId = await requireUserId();
  const t = await getT();
  const units = await listUnits(userId);
  const rows: CubeRow[] = units.map((u) => ({ id: u.id, name: u.name, kind: u.kind, cols: u.cols, rows: u.rows, gridX: u.gridX, gridY: u.gridY }));

  return (
    <div className="page" style={{ maxWidth: 980 }}>
      <header className="top">
        <Link href="/cave" className="back" style={{ marginRight: "auto" }}>← {t.racks.view}</Link>
        <TopTools />
      </header>
      <div className="top"><h1>{t.racks.setupTitle}</h1></div>
      <CellarBuilder units={rows} />
    </div>
  );
}
