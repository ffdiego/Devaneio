import { useState } from 'react';
import type { PlayerGameView } from '../shared/protocol';
import { Hand } from './Hand';
import type { Send } from './PhoneApp';

export function VoteTurn({ view, send }: { view: PlayerGameView; send: Send }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const number = view.table.find(card => card.card === chosen)?.number;
  return (
    <>
      <h2>“{view.clue}”</h2>
      <p className="calm">Qual destas é a carta do narrador?</p>
      <Hand
        cards={view.table.map(({ card, number }) => {
          const mine = view.you.played.includes(card);
          return { card, number, locked: mine, note: mine ? 'Esta é sua' : undefined };
        })}
        chosen={chosen ? [chosen] : []}
        onToggle={card => setChosen(now => (now === card ? null : card))}
        action="É esta"
      />
      <div className="dock">
        <button className="main" disabled={number == null} onClick={() => number != null && send({ type: 'vote', number })}>{number == null ? 'Escolha uma carta' : `Votar na ${number}`}</button>
      </div>
    </>
  );
}
