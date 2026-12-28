import type { CSSProperties } from 'react';
import { Icon, iconColor } from './icons';
import type { Player } from './protocol';

/** O jogador na partida: o ícone num medalhão da cor dele. O tamanho vem do `font-size` de quem usa. */
export function Medallion({ player, lit = false }: { player: Pick<Player, 'icon' | 'away'>; lit?: boolean }) {
  return (
    <span className={`medallion${lit ? ' is-lit' : ''}${player.away ? ' is-away' : ''}`} style={{ '--tone': iconColor(player.icon) } as CSSProperties}>
      <Icon name={player.icon} />
    </span>
  );
}
