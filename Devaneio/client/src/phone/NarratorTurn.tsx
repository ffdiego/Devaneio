import { useState } from 'react';
import { Card } from '../shared/Card';
import type { PlayerGameView } from '../shared/protocol';
import { Hand } from './Hand';
import type { Send } from './PhoneApp';

export function NarratorTurn({ view, send }: { view: PlayerGameView; send: Send }) {
  const [card, setCard] = useState<string | null>(null);
  const [clue, setClue] = useState('');
  if (!card) {
    return (
      <>
        <h2>O sonho é seu</h2>
        <p className="calm">Escolha uma carta em segredo. Depois você dá uma dica sobre ela.</p>
        <Hand cards={view.you.hand.map(item => ({ card: item }))} onToggle={setCard} action="Sonhar com esta" />
      </>
    );
  }
  return (
    <form className="telling" onSubmit={event => { event.preventDefault(); if (clue.trim()) send({ type: 'clue', card, clue: clue.trim() }); }}>
      <Card card={card} />
      <label htmlFor="clue">Qual é a dica?</label>
      <input id="clue" value={clue} onChange={event => setClue(event.target.value)} maxLength={80} autoComplete="off" enterKeyHint="send" placeholder="Palavra, frase, verso…" />
      <p className="calm">Nem óbvia, nem impossível: você só pontua se alguém achar a carta e alguém errar.</p>
      <button className="main" disabled={!clue.trim()}>Contar o sonho</button>
      <button type="button" className="quiet" onClick={() => setCard(null)}>Trocar de carta</button>
    </form>
  );
}
