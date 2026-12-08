// The wine's photo when it has one; otherwise a drawn bottle on a tile of the
// wine's own colour, its vintage on the label.
export function WineTile({ wineId, color, vintage, imageAt, large }: { wineId: string; color: string | null; vintage: number | null; imageAt: Date | null; large?: boolean }) {
  return (
    <span className={large ? "tile tile-lg" : "tile"} data-color={color ?? undefined} aria-hidden>
      {imageAt ? (
        // eslint-disable-next-line @next/next/no-img-element -- small DB-served image; no image optimizer on self-host
        <img src={`/api/wine-image/${wineId}?v=${imageAt.getTime()}`} alt="" loading="lazy" />
      ) : (
        <DrawnBottle vintage={vintage} />
      )}
    </span>
  );
}

// Stands in for a missing photo. Drawn in the tile's text colour, so it follows
// the wine colour and the light/dark theme.
function DrawnBottle({ vintage }: { vintage: number | null }) {
  return (
    <svg className="bottle" viewBox="0 0 46 60" role="presentation">
      <path
        d="M20 5.5h6v2.2h-.7v9.1c0 2.6 5.2 4.6 5.2 10.2v24.6c0 1.7-1.3 2.9-3 2.9h-9c-1.7 0-3-1.2-3-2.9V27c0-5.6 5.2-7.6 5.2-10.2V7.7H20z"
        fill="currentColor" opacity="0.24"
      />
      <rect x="19.7" y="5" width="6.6" height="3.4" rx="1" fill="currentColor" opacity="0.5" />
      <rect x="15.5" y="30" width="15" height="14.5" rx="1.5" fill="currentColor" opacity="0.92" />
      {vintage ? (
        <text x="23" y="39.6" textAnchor="middle" className="bottle-year">{`’${String(vintage).slice(2)}`}</text>
      ) : (
        <circle cx="23" cy="37.2" r="1.6" className="bottle-dot" />
      )}
    </svg>
  );
}
