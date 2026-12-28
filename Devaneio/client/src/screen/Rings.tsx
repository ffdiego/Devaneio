/** Astrolábio que gira devagar atrás de quem está no centro da cena. */
export function Rings() {
  const marks = (count: number, inner: number, outer: number) =>
    Array.from({ length: count }, (_, i) => <path key={i} d={`M0-${inner}V-${outer}`} transform={`rotate(${(i * 360) / count})`} />);
  return (
    <svg className="rings" viewBox="-200 -200 400 400" fill="none" stroke="currentColor" aria-hidden="true">
      <g className="ring-slow">
        <circle r="192" /><circle r="172" />
        {marks(72, 172, 180)}
        {marks(12, 172, 192)}
        {Array.from({ length: 8 }, (_, i) => {
          // As oito fases da lua, uma em cada ponta.
          const lit = i / 4;
          const bulge = Math.abs(1 - (lit > 1 ? 2 - lit : lit) * 2) * 9;
          const waning = lit > 1;
          return (
            <g key={i} transform={`rotate(${i * 45 + 22.5}) translate(0 -150)`}>
              <circle r="9" strokeWidth=".8" />
              {i > 0 && <path d={`M0-9A9 9 0 0 ${waning ? 0 : 1} 0 9A${bulge} 9 0 0 ${(waning ? 2 - lit : lit) > .5 ? (waning ? 0 : 1) : (waning ? 1 : 0)} 0-9Z`} fill="currentColor" stroke="none" />}
            </g>
          );
        })}
      </g>
      <g className="ring-fast">
        <circle r="124" />
        {marks(36, 118, 124)}
        <path d="M0-124 107.4 62H-107.4Z M0 124 107.4-62H-107.4Z" strokeWidth=".6" />
      </g>
    </svg>
  );
}
