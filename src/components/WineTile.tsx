// A label photo when there is one; otherwise the vintage on a tile of the
// wine's own colour.
export function WineTile({ wineId, color, vintage, hasImage, large }: { wineId: string; color: string | null; vintage: number | null; hasImage: boolean; large?: boolean }) {
  return (
    <span className={large ? "tile tile-lg" : "tile"} data-color={color ?? undefined} aria-hidden>
      {hasImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- small DB-served image; no image optimizer on self-host
        <img src={`/api/wine-image/${wineId}`} alt="" loading="lazy" />
      ) : vintage ? `’${String(vintage).slice(2)}` : "·"}
    </span>
  );
}
