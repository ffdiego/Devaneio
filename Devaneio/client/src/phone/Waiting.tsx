import type { ReactNode } from 'react';
import { Card } from '../shared/Card';
import { Medallion } from '../shared/Medallion';
import type { Player } from '../shared/protocol';
import { Hand } from './Hand';

export function Waiting({ player, title, cards = [], hand, children }: { player?: Player; title: string; cards?: string[]; hand?: string[]; children: ReactNode }) {
  return (
    <div className="waiting">
      {player && <Medallion player={player} lit />}
      <h2>{title}</h2>
      <p className="calm">{children}</p>
      {cards.length > 0 && <div className="waiting-cards">{cards.map(card => <Card key={card} card={card} />)}</div>}
      {hand && <Hand cards={hand.map(card => ({ card }))} />}
    </div>
  );
}
