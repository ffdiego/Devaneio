import { type CSSProperties, useState } from 'react';
import { Icon, iconColor, icons } from '../shared/icons';
import { Medallion } from '../shared/Medallion';
import { type PlayerGameView, findPlayer } from '../shared/protocol';
import type { Send } from './PhoneApp';

export function IconPicker({ view, send, onPick }: { view: PlayerGameView; send: Send; onPick?: () => void }) {
  return (
    <div className="icons">
      {Object.entries(icons).map(([key, icon]) => {
        const owner = view.players.find(player => player.icon === key);
        const mine = owner?.id === view.you.id;
        return (
          <button key={key} className={mine ? 'is-mine' : ''} style={{ '--tone': iconColor(key) } as CSSProperties} disabled={!!owner && !mine} aria-pressed={mine} onClick={() => { send({ type: 'icon', icon: key }); onPick?.(); }}>
            <Icon name={key} />
            <span>{owner && !mine ? owner.name : icon.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** O medalhão do alto da tela. Com a partida em andamento, um toque troca o ícone enquanto o servidor permitir. */
export function MyMedallion({ view, send }: { view: PlayerGameView; send: Send }) {
  const [open, setOpen] = useState(false);
  const medallion = <Medallion player={findPlayer(view, view.you.id)!} />;
  if (view.phase === 'Lobby' || !view.you.canChooseIcon) return medallion;
  return (
    <>
      <button aria-label="Trocar de ícone" onClick={() => setOpen(true)}>{medallion}</button>
      {open && (
        <div className="sheet" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label="Trocar de ícone" onClick={event => event.stopPropagation()}>
            <IconPicker view={view} send={send} onPick={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
