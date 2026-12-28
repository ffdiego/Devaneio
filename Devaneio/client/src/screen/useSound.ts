import { useEffect, useRef, useState } from 'react';
import type { GameView } from '../shared/protocol';
import { type Desk, createDesk, sounds } from './sound';

/** Toca o que mudou entre um estado e o seguinte. Devolve se o navegador já liberou o som. */
export function useSound(view: GameView | null) {
  const desk = useRef<Desk | null>(null);
  const previous = useRef<GameView | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const ctx = new AudioContext();
    desk.current = createDesk(ctx);
    const sync = () => setReady(ctx.state === 'running');
    const unlock = () => { void ctx.resume(); };
    ctx.addEventListener('statechange', sync);
    addEventListener('pointerdown', unlock);
    addEventListener('keydown', unlock);
    sync();
    return () => {
      removeEventListener('pointerdown', unlock);
      removeEventListener('keydown', unlock);
      void ctx.close();
    };
  }, []);

  useEffect(() => {
    const before = previous.current;
    previous.current = view;
    const table = desk.current;
    if (!view || !before || !table || table.ctx.state !== 'running') return;
    const now = table.ctx.currentTime + .02;
    const readyCount = (state: GameView) => state.players.filter(player => player.ready).length;

    if (view.phase === 'Lobby' && view.players.length > before.players.length) sounds.join(table, now, view.players.length);
    if (view.phase === before.phase && view.phase === 'Disguise' && readyCount(view) > readyCount(before)) sounds.card(table, now, readyCount(view));
    if (view.phase === before.phase && view.phase === 'Vote' && readyCount(view) > readyCount(before)) sounds.voted(table, now, readyCount(view));

    if (view.phase === 'Reveal' && (before.phase !== 'Reveal' || before.revealed !== view.revealed)) {
      // Os mesmos instantes de `Spotlight`.
      const truth = view.table.find(card => card.number === view.revealing)?.truth;
      if (!truth) return;
      const votes = truth.voterIds.length;
      if (truth.isNarrator) sounds.hush(table, now); else sounds.spotlight(table, now);
      truth.voterIds.forEach((_, i) => sounds.vote(table, now + 1 + i * .8, i));
      if (truth.isNarrator) sounds.narrator(table, now + 1.9 + votes * .8); else sounds.owner(table, now + 1.3 + votes * .8);
    }
    if (view.phase === before.phase) return;
    if (view.phase === 'Clue') sounds.dreaming(table, now);
    if (view.phase === 'Disguise') sounds.clue(table, now);
    if (view.phase === 'Vote') sounds.deal(table, now, view.table.length);
    if (view.phase === 'Scores') sounds.scores(table, now);
    if (view.phase === 'Finished') sounds.finale(table, now);
  }, [view]);

  // Nos últimos segundos de quem está pensando, a lua avisa.
  useEffect(() => {
    if (!view?.remainingMs || !['Clue', 'Disguise', 'Vote'].includes(view.phase)) return;
    const ids = [5, 4, 3, 2, 1].map(second => view.remainingMs! - second * 1000).filter(wait => wait > 0)
      .map(wait => setTimeout(() => { const table = desk.current; if (table?.ctx.state === 'running') sounds.tick(table, table.ctx.currentTime); }, wait));
    return () => ids.forEach(clearTimeout);
  }, [view]);
  return ready;
}
