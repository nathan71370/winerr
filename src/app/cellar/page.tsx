import { auth } from "@/auth/session";
import { logoutUrl } from "limperiam-auth-client";
import { redirect } from "next/navigation";
import { listCellar } from "@/cellar/queries";
import { deleteBottleAction, markDrunkAction } from "@/cellar/actions";
import { filterAndSort, filterOptions, type CellarParams } from "@/cellar/filters";
import { drinkStatus } from "@/cellar/drink-status";
import { RowRating } from "@/cellar/RowRating";
import { latestSnapshots } from "@/price/queries";
import { cellarValue } from "@/price/valuation";
import { ConfirmButton } from "@/components/ConfirmButton";

export default async function CellarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const sp = await searchParams;
  const windowKeys = ["young", "ready", "soon", "past"] as const;
  const params: CellarParams = {
    color: sp.color || undefined,
    region: sp.region || undefined,
    status: sp.status === "drunk" ? "drunk" : "in_cellar",
    sort: (sp.sort as CellarParams["sort"]) || "recent",
    window: windowKeys.includes(sp.window as (typeof windowKeys)[number]) ? (sp.window as CellarParams["window"]) : undefined,
  };

  const all = await listCellar(session.user.id);
  const bottles = filterAndSort(all, params);
  const options = filterOptions(all);
  const inCellar = all.filter((b) => b.status === "in_cellar");
  const snapshots = await latestSnapshots([...new Set(inCellar.map((b) => b.wineId))]);
  const value = cellarValue(inCellar.map((b) => ({
    quantity: b.quantity,
    purchasePrice: b.purchasePrice != null ? Number(b.purchasePrice) : null,
    estimate: snapshots.get(b.wineId)?.estimate ?? null,
  })));
  const fmtEur = (n: number) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} €`;
  const year = new Date().getFullYear();

  return (
    <main className="page" style={{ maxWidth: 820 }}>
      <header className="page-header">
        <h1 style={{ fontSize: "var(--t-h1)" }}>Ma cave</h1>
        <div className="page-links desktop-only">
          <a href="/settings">Réglages</a>
          <a href="/cave">Ma cave (3D)</a>
          <a href="/cellar/add">+ Ajouter</a>
          {/* POST to limperiam-auth, never a link: its logout route refuses GET
              so that an <img> on a third-party site can't sign people out of
              every *.limperiam.com app. */}
          <form method="post" action={logoutUrl()}>
            <button style={{ background: "none", border: "none", color: "var(--ink-mute)", cursor: "pointer", fontSize: "var(--t-small)" }}>Déconnexion</button>
          </form>
        </div>
      </header>

      {value.estimated > 0 && (
        <p style={{ marginTop: "var(--s-3)", fontSize: "var(--t-small)", color: "var(--ink-soft)" }}>
          Valeur estimée : <b style={{ fontFamily: "var(--serif)", fontSize: "var(--t-h3)", color: "var(--ink)" }}>{fmtEur(value.estimated)}</b>
          {value.purchase > 0 && (
            <>
              {" "}· achat : {fmtEur(value.purchase)}
              {value.deltaPct != null && (
                <span style={{ marginLeft: "var(--s-2)", color: value.deltaPct >= 0 ? "var(--good)" : "var(--warn)", fontWeight: 600 }}>
                  {value.deltaPct >= 0 ? "+" : ""}{value.deltaPct} %
                </span>
              )}
            </>
          )}
        </p>
      )}

      {(() => {
        const activeFilters = [params.status === "drunk", params.color, params.region, params.window, params.sort !== "recent"].filter(Boolean).length;
        const filterForm = (
      <form method="get" className="filters">
        <select name="status" defaultValue={params.status} style={ctrl} aria-label="Statut">
          <option value="in_cellar">En cave</option>
          <option value="drunk">Bues</option>
        </select>
        <select name="color" defaultValue={params.color ?? ""} style={ctrl} aria-label="Couleur">
          <option value="">Toutes couleurs</option>
          {options.colors.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select name="region" defaultValue={params.region ?? ""} style={ctrl} aria-label="Région">
          <option value="">Toutes régions</option>
          {options.regions.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        <select name="window" defaultValue={params.window ?? ""} style={ctrl} aria-label="Fenêtre de dégustation">
          <option value="">Toutes fenêtres</option>
          <option value="ready">À l’apogée</option>
          <option value="soon">À boire vite</option>
          <option value="young">Trop jeune</option>
          <option value="past">Apogée passée</option>
        </select>
        <select name="sort" defaultValue={params.sort} style={ctrl} aria-label="Tri">
          <option value="recent">Récents</option>
          <option value="name">Nom</option>
          <option value="vintage">Millésime</option>
          <option value="drink">À boire avant</option>
          <option value="price">Prix</option>
          <option value="rating">Note</option>
        </select>
        <button style={{ ...ctrl, background: "var(--accent)", color: "#fff", border: "none", cursor: "pointer" }}>Filtrer</button>
      </form>
        );
        return (
          <div style={{ marginTop: "var(--s-5)" }}>
            <div className="desktop-only">{filterForm}</div>
            {/* phones: the five selects fold behind a toggle so the list stays on screen */}
            <details className="filters-toggle">
              <summary>
                Filtres et tri{activeFilters > 0 ? ` · ${activeFilters} actif${activeFilters > 1 ? "s" : ""}` : ""}
                <span aria-hidden>▾</span>
              </summary>
              {filterForm}
            </details>
            <p style={{ marginTop: "var(--s-3)", fontSize: "var(--t-meta)", color: "var(--ink-mute)" }}>
              {bottles.reduce((s, b) => s + b.quantity, 0)} bouteille(s) · {bottles.length} référence(s)
            </p>
          </div>
        );
      })()}

      {bottles.length === 0 ? (
        <div style={{ marginTop: "var(--s-8)", textAlign: "center", padding: "var(--s-8)", border: "1px dashed var(--line)", borderRadius: "var(--radius-lg)", background: "var(--card)" }}>
          <p style={{ fontFamily: "var(--serif)", fontSize: "var(--t-h2)" }}>Aucune bouteille</p>
          <p style={{ color: "var(--ink-mute)", fontSize: "var(--t-small)", marginTop: "var(--s-2)" }}>
            <a href="/cellar/add">Ajoute une bouteille</a>.
          </p>
        </div>
      ) : (
        <ul style={{ listStyle: "none", marginTop: "var(--s-3)", display: "grid", gap: "var(--s-3)" }}>
          {bottles.map((b) => {
            const ds = drinkStatus(b.drinkFrom, b.drinkTo, year);
            return (
              <li key={b.itemId} className="bottle-row">
                <div className="bottle-main">
                  {/* eslint-disable-next-line @next/next/no-img-element -- tiny DB-served thumbnail; no image optimizer on self-host */}
                  <img src={`/api/wine-image/${b.wineId}`} alt="" width={40} height={54}
                    style={{ objectFit: "cover", borderRadius: "var(--radius-sm)", border: "1px solid var(--line)", background: "var(--cream-deep)", flex: "none" }} />
                  <div style={{ minWidth: 0 }}>
                    <a href={`/wine/${b.wineId}`} style={{ fontFamily: "var(--serif)", fontSize: "var(--t-h3)", lineHeight: "var(--lh-tight)", color: "var(--ink)", display: "block", overflowWrap: "anywhere" }}>
                      {b.producer}{b.cuvee ? ` · ${b.cuvee}` : ""}{b.vintage ? ` ${b.vintage}` : ""}
                    </a>
                    <div style={{ color: "var(--ink-mute)", fontSize: "var(--t-small)" }}>
                      {b.region ?? "—"} · {b.color ?? "—"} · ×{b.quantity}
                      {b.purchasePrice ? ` · ${b.purchasePrice} €` : ""}
                    </div>
                    {ds && (
                      <span style={{ display: "inline-block", marginTop: 4, fontSize: "var(--t-meta)", color: "#fff", background: ds.color, padding: "2px 8px", borderRadius: "var(--radius-pill)" }}>
                        {ds.label}
                      </span>
                    )}
                    <div style={{ marginTop: 6 }}>
                      <RowRating wineId={b.wineId} value={b.rating != null ? Number(b.rating) : null} />
                    </div>
                  </div>
                </div>
                <div className="bottle-actions">
                  <a href={`/cave?wine=${b.wineId}`} className="chip-btn" style={{ color: "var(--accent-deep)" }}>Localiser</a>
                  <a href={`/cellar/${b.itemId}/edit`} className="chip-btn">Éditer</a>
                  {b.status === "in_cellar" && (
                    <form action={markDrunkAction}>
                      <input type="hidden" name="itemId" value={b.itemId} />
                      <button className="chip-btn">Bue −1</button>
                    </form>
                  )}
                  <form action={deleteBottleAction}>
                    <input type="hidden" name="itemId" value={b.itemId} />
                    <ConfirmButton className="chip-btn" style={{ color: "var(--warn)" }}
                      message={`Supprimer ${b.producer}${b.vintage ? ` ${b.vintage}` : ""} de ta cave ?`}>Suppr.</ConfirmButton>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

const ctrl: React.CSSProperties = { padding: "var(--s-2) var(--s-3)", border: "1px solid var(--line)", borderRadius: "var(--radius-sm)", background: "var(--card)", fontSize: "var(--t-small)" };
