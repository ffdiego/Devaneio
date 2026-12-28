import { motion } from 'motion/react';
import { Medallion } from '../shared/Medallion';
import type { GameView } from '../shared/protocol';
import { ranking } from '../shared/protocol';
import { Rings } from './Rings';

export function Finale({ view }: { view: GameView }) {
  const ranked = ranking(view.players);
  const winners = ranked.filter(({ rank }) => rank === 1);
  const others = ranked.filter(({ rank }) => rank > 1);
  return (
    <div className="finale">
      <div className="rays" />
      <Rings />
      <motion.p className="finale-title" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .4, duration: 1 }}>{winners.length > 1 ? 'Sonharam mais alto' : 'Sonhou mais alto'}</motion.p>
      <div className="winners" data-many={winners.length > 3 || undefined}>
        {winners.map(({ player }, i) => (
          <motion.div key={player.id} initial={{ scale: .2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 60, damping: 11, delay: 1 + i * .3 }}>
            <Medallion player={player} lit /><h1>{player.name}</h1><p>{player.score} pontos</p>
          </motion.div>
        ))}
      </div>
      <ol className="others">
        {others.map(({ player, rank }, i) => (
          <motion.li key={player.id} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.2 + i * .15 }}>
            <span>{rank}º</span><Medallion player={player} /><b>{player.name}</b><strong>{player.score}</strong>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}
