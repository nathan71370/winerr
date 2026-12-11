import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUserId } from "@/auth/require-user";
import { getCellarItem } from "@/cellar/queries";
import { listUnits, listPlacementsForItem } from "@/cave/queries";
import { compartmentKeys } from "@/cave/compartments";
import { unplaceAction } from "@/cave/actions";
import { unplacedQuantity } from "@/cave/placement";
import { getT } from "@/i18n/server";
import { TopTools } from "@/components/TopTools";
import { EditBottleForm } from "./EditBottleForm";
import { PlaceForm } from "./PlaceForm";

export default async function EditBottlePage({ params }: { params: Promise<{ itemId: string }> }) {
  const userId = await requireUserId();
  const t = await getT();
  const { itemId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(itemId)) notFound();
  const b = await getCellarItem(userId, itemId);
  if (!b) notFound();

  const units = await listUnits(userId);
  const itemPlacements = await listPlacementsForItem(userId, b.itemId);
  const unitOptions = units.map((u) => ({ id: u.id, name: u.name, compartments: compartmentKeys({ kind: u.kind, cols: u.cols, rows: u.rows }) }));
  const unplaced = b.status === "in_cellar" ? unplacedQuantity(b.quantity, itemPlacements) : 0;

  return (
    <div className="page page-narrow">
      <header className="top">
        <Link href={`/wine/${b.wineId}`} className="back" style={{ marginRight: "auto" }}>← {b.producer}</Link>
        <TopTools />
      </header>
      <div className="top"><h1>{t.form.editTitle}</h1></div>
      <EditBottleForm
        itemId={b.itemId} wineId={b.wineId}
        initial={{
          producer: b.producer ?? "", cuvee: b.cuvee ?? "", vintage: b.vintage != null ? String(b.vintage) : "",
          region: b.region ?? "", country: b.country ?? "", color: b.color ?? "rouge", grapes: b.grapes ?? "",
          quantity: String(b.quantity), volumeMl: String(b.volumeMl), purchasePrice: b.purchasePrice ?? "", purchaseDate: b.purchaseDate ?? "",
        }}
      />

      <h2 className="section-title">{t.racks.storage}</h2>
      <section className="surface-block" style={{ display: "grid", gap: 12 }}>
        <p className="muted small">{t.racks.unstored(unplaced)}</p>
        {itemPlacements.length > 0 && (
          <ul className="owns" style={{ margin: 0 }}>
            {itemPlacements.map((p) => (
              <li key={p.id} className="row-between">
                <span>{units.find((u) => u.id === p.unitId)?.name ?? "?"} · {p.compartment} · <b className="num">×{p.quantity}</b></span>
                <form action={unplaceAction}>
                  <input type="hidden" name="placementId" value={p.id} />
                  <button className="link">{t.racks.takeOut}</button>
                </form>
              </li>
            ))}
          </ul>
        )}
        {unplaced > 0 && unitOptions.length > 0 && <PlaceForm cellarItemId={b.itemId} units={unitOptions} max={unplaced} />}
        {unitOptions.length === 0 && <p className="small"><Link href="/cave/setup" className="link">{t.racks.setupFirst}</Link> {t.racks.setupFirstTail}</p>}
      </section>
    </div>
  );
}
