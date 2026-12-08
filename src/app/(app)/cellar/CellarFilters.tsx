"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef } from "react";
import { useT } from "@/i18n/client";

export type FilterValues = { q: string; status: string; color: string; region: string; window: string; sort: string };
const DEFAULTS: FilterValues = { q: "", status: "in_cellar", color: "", region: "", window: "", sort: "recent" };

// Filters live in the URL, so a filtered list can be bookmarked and the back
// button undoes a filter. Defaults are left out of the address.
export function CellarFilters({ values, colors, regions }: { values: FilterValues; colors: string[]; regions: string[] }) {
  const t = useT();
  const router = useRouter();
  const path = usePathname();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const href = (patch: Partial<FilterValues>) => {
    const next = { ...values, ...patch };
    const qs = new URLSearchParams();
    for (const k of Object.keys(DEFAULTS) as (keyof FilterValues)[]) if (next[k] && next[k] !== DEFAULTS[k]) qs.set(k, next[k]);
    const s = qs.toString();
    return s ? `${path}?${s}` : path;
  };
  const go = (patch: Partial<FilterValues>) => router.replace(href(patch), { scroll: false });

  return (
    <div className="filters">
      <div className="filters-row">
        <input
          className="search" type="search" defaultValue={values.q} placeholder={t.list.search} aria-label={t.list.search}
          onChange={(e) => {
            const q = e.target.value;
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => go({ q }), 250);
          }}
        />
        <nav className="seg" aria-label={t.list.statusLabel}>
          <Link href={href({ status: "in_cellar" })} replace scroll={false} aria-current={values.status === "in_cellar" ? "true" : undefined}>{t.list.inCellar}</Link>
          <Link href={href({ status: "drunk" })} replace scroll={false} aria-current={values.status === "drunk" ? "true" : undefined}>{t.list.drunk}</Link>
        </nav>
      </div>
      <div className="chips">
        {colors.map((c) => (
          <Link key={c} className="chip" href={href({ color: values.color === c ? "" : c })} replace scroll={false} aria-current={values.color === c ? "true" : undefined}>
            <span className="dot" data-color={c} />{t.colors[c] ?? c}
          </Link>
        ))}
        {regions.length > 1 && (
          <label className="select">
            <span className="sr">{t.list.regionLabel}</span>
            <select value={values.region} onChange={(e) => go({ region: e.target.value })}>
              <option value="">{t.list.allRegions}</option>
              {regions.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
        )}
        <label className="select">
          <span className="sr">{t.list.windowLabel}</span>
          <select value={values.window} onChange={(e) => go({ window: e.target.value })}>
            <option value="">{t.list.allWindows}</option>
            {["ready", "soon", "young", "past"].map((k) => <option key={k} value={k}>{t.drink.filter[k]}</option>)}
          </select>
        </label>
        <label className="select">
          <span className="sr">{t.list.sortLabel}</span>
          <select value={values.sort} onChange={(e) => go({ sort: e.target.value })}>
            {Object.keys(t.list.sort).map((k) => <option key={k} value={k}>{t.list.sortBy(t.list.sort[k])}</option>)}
          </select>
        </label>
      </div>
    </div>
  );
}
