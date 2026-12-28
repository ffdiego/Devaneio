import { animate, motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useTimeline } from '../shared/hooks';
import { iconColor } from '../shared/icons';
import { Medallion } from '../shared/Medallion';
import type { GainReason, GameView } from '../shared/protocol';
import { ranking } from '../shared/protocol';

const reasons: Record<GainReason, (points: number) => string> = {
  ClueLanded: () => 'dica na medida',
  FoundNarrator: () => 'achou o sonho',
  ClueFailed: () => 'a dica falhou',
  Deceived: points => (points === 1 ? 'voto recebido' : 'votos recebidos'),
};

/** Começa com o placar de antes, soma os pontos da rodada e reposiciona. */
export function Scores({ view }: { view: GameView }) {
  const step = useTimeline([900, 2600, 3800]);
  const gainsOf = (id: string) => view.gains.filter(gain => gain.playerId === id);
  const before = view.players.map(player => ({ ...player, score: player.score - gainsOf(player.id).reduce((sum, gain) => sum + gain.points, 0) }));
  const counted = step >= 2 ? view.players : before;
  const ordered = ranking(step >= 3 ? view.players : before).map(({ player }) => player.id);
  const top = Math.max(view.targetScore, ...view.players.map(player => player.score));
  return (
    <div className="scores">
      <header><h1>Placar</h1><p>Vence quem chegar a {view.targetScore}</p></header>
      <ol data-crowd={view.players.length > 7 || undefined}>
        {ordered.map(id => {
          const player = counted.find(other => other.id === id)!;
          return (
            <motion.li key={id} layout transition={{ type: 'spring', stiffness: 80, damping: 17 }} style={{ '--tone': iconColor(player.icon) } as React.CSSProperties}>
              <Medallion player={player} />
              <b>{player.name}</b>
              <div className="path"><i style={{ width: `${(player.score / top) * 100}%` }} /></div>
              <div className="gains">
                {step >= 1 && gainsOf(id).map((gain, i) => (
                  <motion.span key={gain.reason} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * .35 }}>+{gain.points} {reasons[gain.reason](gain.points)}</motion.span>
                ))}
              </div>
              <Counter value={player.score} />
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}

function Counter({ value }: { value: number }) {
  const element = useRef<HTMLElement>(null);
  const shown = useRef(value);
  useEffect(() => {
    const controls = animate(shown.current, value, { duration: .9, onUpdate: now => { shown.current = now; if (element.current) element.current.textContent = String(Math.round(now)); } });
    return () => controls.stop();
  }, [value]);
  return <strong ref={element}>{Math.round(shown.current)}</strong>;
}
