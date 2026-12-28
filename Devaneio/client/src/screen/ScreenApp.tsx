import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { useMemo } from 'react';
import { Moon } from '../shared/Moon';
import type { GameView, Hello } from '../shared/protocol';
import { useGameSocket } from '../shared/useGameSocket';
import { CardTable } from './CardTable';
import { Disguise, Dreaming } from './Dream';
import { Finale } from './Finale';
import { Lobby } from './Lobby';
import { Mist } from './Mist';
import { Scores } from './Scores';
import { useSound } from './useSound';
import './screen.css';

function sceneOf(view: GameView, joinHost: string | null) {
  switch (view.phase) {
    case 'Lobby': return { key: 'lobby', scene: <Lobby view={view} joinHost={joinHost} /> };
    case 'Clue': return { key: `clue-${view.narratorId}-${view.round}`, scene: <Dreaming view={view} /> };
    case 'Disguise': return { key: `disguise-${view.round}`, scene: <Disguise view={view} /> };
    // Votação e revelação são a mesma mesa: as cartas não saem de cena.
    case 'Vote':
    case 'Reveal': return { key: `table-${view.round}`, scene: <CardTable view={view} /> };
    case 'Scores': return { key: `scores-${view.round}`, scene: <Scores view={view} /> };
    case 'Finished': return { key: 'finale', scene: <Finale view={view} /> };
  }
}

/** A tela só mostra: os comandos vêm dos celulares. */
export function ScreenApp() {
  const hello = useMemo<Hello>(() => ({ type: 'screen' }), []);
  const { view, joinHost, status } = useGameSocket<GameView>(hello);
  const soundReady = useSound(view);
  const current = view && sceneOf(view, joinHost);
  return (
    <main className="screen">
      <Mist phase={view?.phase ?? 'Lobby'} />
      <LayoutGroup>
        <AnimatePresence mode="wait">
          {current && (
            <motion.div key={current.key} className="scene" initial={{ opacity: 0, filter: 'blur(12px)' }} animate={{ opacity: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }} exit={{ opacity: 0, filter: 'blur(12px)' }} transition={{ duration: .5 }}>
              {current.scene}
            </motion.div>
          )}
        </AnimatePresence>
      </LayoutGroup>
      {view && ['Clue', 'Disguise', 'Vote'].includes(view.phase) && <div className="corner"><Moon view={view} /></div>}
      {!soundReady && <p className="sound-hint">Clique em qualquer lugar para ligar o som</p>}
      {status === 'reconnecting' && <div className="offline" role="alert"><h1>O sonho se desfez</h1><p>Sem conexão com o servidor. Tentando de novo…</p></div>}
    </main>
  );
}
