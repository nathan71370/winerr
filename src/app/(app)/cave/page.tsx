import Link from "next/link";
import { eq } from "drizzle-orm";
import { requireUserId } from "@/auth/require-user";
import { db } from "@/db";
import { wines } from "@/db/schema";
import { listUnits, unplacedTray, caveContents, locateWinePlacements } from "@/cave/queries";
import { highlightSet } from "@/cave/group";
import { getT } from "@/i18n/server";
import { TopTools } from "@/components/TopTools";
import { CaveBoard, type BoardUnit, type TrayItem } from "./CaveBoard";

export default async function CavePage({ searchParams }: { searchParams: Promise<{ wine?: string }> }) {
  const userId = await requireUserId();
  const t = await getT();
  const sp = await searchParams;
  const wineId = sp.wine && /^[0-9a-f-]{36}$/i.test(sp.wine) ? sp.wine : null;

  const [units, tray, contents] = await Promise.all([listUnits(userId), unplacedTray(userId), caveContents(userId)]);
  const boardUnits: BoardUnit[] = units.map((u) => ({ id: u.id, name: u.name, kind: u.kind, cols: u.cols, rows: u.rows, gridX: u.gridX, gridY: u.gridY }));
  const trayItems: TrayItem[] = tray.map((x) => ({ itemId: x.itemId, producer: x.producer, cuvee: x.cuvee, vintage: x.vintage, color: x.color, unplaced: x.unplaced }));

  let highlight: string[] = [];
  let locate: { wineLabel: string } | null = null;
  if (wineId) {
    highlight = [...highlightSet(await locateWinePlacements(userId, wineId))];
    const w = (await db.select({ producer: wines.producer, cuvee: wines.cuvee, vintage: wines.vintage }).from(wines).where(eq(wines.id, wineId)).limit(1))[0];
    if (w) locate = { wineLabel: `${w.producer}${w.cuvee ? ` ${w.cuvee}` : ""}${w.vintage ? ` ${w.vintage}` : ""}` };
  }

  return (
    <div className="page" style={{ maxWidth: 940 }}>
      <header className="top">
        <h1>{t.racks.title}</h1>
        <Link href="/cave/setup" className="btn btn-quiet btn-sm">{t.racks.setup}</Link>
        <TopTools />
      </header>

      {boardUnits.length === 0 ? (
        <div className="empty dashed">
          <h2>{t.racks.empty}</h2>
          <p className="muted">{t.racks.emptyHint}</p>
          <Link href="/cave/setup" className="btn">{t.racks.setup}</Link>
        </div>
      ) : (
        <CaveBoard units={boardUnits} contents={contents} tray={trayItems} highlight={highlight} locate={locate} />
      )}
    </div>
  );
}
