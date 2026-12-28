import { AnimatePresence, motion } from 'motion/react';
import { Card } from '../shared/Card';
import { Medallion } from '../shared/Medallion';
import type { GameView } from '../shared/protocol';
import { findPlayer } from '../shared/protocol';
import { Rings } from './Rings';

/** O narrador pensa na dica, com as cartas flutuando em volta. */
export function Dreaming({ view }: { view: GameView }) {
  const narrator = findPlayer(view, view.narratorId);
  if (!narrator) return null;
  return (
    <div className="dreaming">
      <div className="orbit">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="orbit-card" style={{ '--turn': `${(i * 360) / 7}deg` } as React.CSSProperties}><Card faceDown /></div>
        ))}
      </div>
      <Rings />
      <motion.div className="dreamer" initial={{ scale: .4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 1, ease: 'easeOut' }}>
        <Medallion player={narrator} lit />
        <h1>{narrator.name}</h1>
        <p>está sonhando uma dica</p>
      </motion.div>
    </div>
  );
}

/** A dica apareceu; cada carta escolhida cai virada na frente de quem a jogou. */
export function Disguise({ view }: { view: GameView }) {
  const narrator = findPlayer(view, view.narratorId);
  const playing = view.players.filter(player => !player.waiting);
  return (
    <div className="disguise">
      <Clue view={view} big />
      <p className="hint">Escolham, da própria mão, {playing.length === 3 ? 'duas cartas que combinem' : 'uma carta que combine'} com o sonho de {narrator?.name}</p>
      <div className="spread">
        {playing.map(player => {
          const played = player.ready || player.id === view.narratorId;
          return (
            <div key={player.id} className="spread-seat">
              <div className="slot">
                <AnimatePresence>
                  {played && (
                    <motion.div initial={{ y: '-60vh', rotate: -40, opacity: 0 }} animate={{ y: 0, rotate: (player.name.length % 5) - 2, opacity: 1 }} transition={{ type: 'spring', stiffness: 70, damping: 13 }}>
                      <Card faceDown />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <Medallion player={player} lit={played} />
              <b>{player.name}</b>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Clue({ view, big = false }: { view: GameView; big?: boolean }) {
  const narrator = findPlayer(view, view.narratorId);
  const words = view.clue.split(/\s+/);
  return (
    <motion.header layout className={`clue${big ? ' is-big' : ''}${view.clue.length > 34 ? ' is-long' : ''}`}>
      {narrator && <Medallion player={narrator} />}
      <h1 aria-label={view.clue}>
        {words.map((word, i) => (
          <motion.span key={i} aria-hidden="true" initial={big ? { opacity: 0, filter: 'blur(14px)', y: 20 } : false} animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }} transition={{ delay: .3 + i * .22, duration: .9 }}>
            {word}{' '}
          </motion.span>
        ))}
      </h1>
    </motion.header>
  );
}
