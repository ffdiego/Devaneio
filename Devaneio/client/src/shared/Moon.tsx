import type { GameView } from './protocol';
import { useRemaining } from './hooks';

/** O relógio do jogo é uma lua que míngua: cheia no começo do prazo, nova quando ele acaba. */
export function Moon({ view }: { view: GameView }) {
  const { seconds, fraction, active } = useRemaining(view);
  if (!active) return null;
  const bulge = Math.abs(1 - 2 * fraction) * 40;
  const urgent = seconds <= 10;
  return (
    <div className={`moon${urgent ? ' is-urgent' : ''}`} role="timer" aria-label={`${seconds} segundos`}>
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <circle r="40" className="moon-dark" />
        <path d={`M0-40A40 40 0 0 0 0 40A${bulge} 40 0 0 ${fraction > .5 ? 0 : 1} 0-40Z`} className="moon-lit" />
        <circle r="46" className="moon-ring" />
      </svg>
      {urgent && <strong>{seconds}</strong>}
    </div>
  );
}
