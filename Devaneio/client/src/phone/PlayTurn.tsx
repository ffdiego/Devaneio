import { useState } from 'react';
import type { PlayerGameView } from '../shared/protocol';
import { Hand } from './Hand';
import type { Send } from './PhoneApp';

export function PlayTurn({ view, send }: { view: PlayerGameView; send: Send }) {
  const need = view.you.cardsToPlay;
  const [chosen, setChosen] = useState<string[]>([]);
  // Com o número certo de cartas, escolher mais uma troca a mais antiga.
  const toggle = (card: string) => setChosen(now => (now.includes(card) ? now.filter(other => other !== card) : [...now, card].slice(-need)));
  return (
    <>
      <h2>“{view.clue}”</h2>
      <p className="calm">{need === 1 ? 'Escolha a carta sua que melhor se passa por esta dica.' : `Escolha ${need} cartas suas que se passem por esta dica.`}</p>
      <Hand cards={view.you.hand.map(card => ({ card }))} chosen={chosen} onToggle={toggle} />
      <div className="dock">
        <button className="main" disabled={chosen.length !== need} onClick={() => send({ type: 'play', cards: chosen })}>
          {need === 1 ? 'Entregar a carta' : `Entregar as cartas (${chosen.length} de ${need})`}
        </button>
      </div>
    </>
  );
}
