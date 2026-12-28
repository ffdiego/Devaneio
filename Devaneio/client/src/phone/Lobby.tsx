import type { CSSProperties } from 'react';
import { Icon, iconColor, icons } from '../shared/icons';
import { type PlayerGameView, findPlayer } from '../shared/protocol';
import type { Send } from './PhoneApp';

export function Lobby({ view, send }: { view: PlayerGameView; send: Send }) {
  const isLeader = view.leaderId === view.you.id;
  return (
    <>
      <section>
        <h2>Escolha seu ícone</h2>
        <div className="icons">
          {Object.entries(icons).map(([key, icon]) => {
            const owner = view.players.find(player => player.icon === key);
            const mine = owner?.id === view.you.id;
            return (
              <button key={key} className={mine ? 'is-mine' : ''} style={{ '--tone': iconColor(key) } as CSSProperties} disabled={!!owner && !mine} aria-pressed={mine} onClick={() => send({ type: 'icon', icon: key })}>
                <Icon name={key} />
                <span>{owner && !mine ? owner.name : icon.label}</span>
              </button>
            );
          })}
        </div>
      </section>
      {isLeader ? <LeaderOptions view={view} send={send} /> : <p className="calm">{findPlayer(view, view.leaderId)?.name} escolhe os packs e começa a partida.</p>}
    </>
  );
}

/** Quem entrou primeiro escolhe com que imagens jogar, até quantos pontos e quanto tempo há para pensar. */
function LeaderOptions({ view, send }: { view: PlayerGameView; send: Send }) {
  const selected = view.packs.filter(pack => pack.selected).map(pack => pack.id);
  const configure = (change: Partial<{ targetScore: number; thinkSeconds: number; packs: string[] }>) =>
    send({ type: 'configure', targetScore: view.targetScore, thinkSeconds: view.thinkSeconds, packs: selected, ...change });
  const cards = view.packs.filter(pack => pack.selected).reduce((sum, pack) => sum + pack.count, 0);
  return (
    <>
      <section>
        <h2>Packs</h2>
        {view.packs.map(pack => (
          <label key={pack.id} className="pack">
            <input type="checkbox" checked={pack.selected} onChange={() => configure({ packs: pack.selected ? selected.filter(id => id !== pack.id) : [...selected, pack.id] })} />
            <b>{pack.id}</b>
            <span>{pack.count} {pack.count === 1 ? 'carta' : 'cartas'}</span>
          </label>
        ))}
        {view.packs.length > 1 && <p className="calm">{cards} cartas no baralho</p>}
      </section>
      <section>
        <Stepper label="Pontos para vencer" value={view.targetScore} step={5} min={5} max={100} onChange={targetScore => configure({ targetScore })} />
        <Stepper label="Tempo para pensar" value={view.thinkSeconds} step={15} min={30} max={300} unit="s" onChange={thinkSeconds => configure({ thinkSeconds })} />
      </section>
      <div className="dock">
        {view.startProblem && <p>{view.startProblem}</p>}
        <button className="main" disabled={!!view.startProblem} onClick={() => send({ type: 'start' })}>Começar a sonhar</button>
      </div>
    </>
  );
}

function Stepper({ label, value, step, min, max, unit = '', onChange }: { label: string; value: number; step: number; min: number; max: number; unit?: string; onChange: (value: number) => void }) {
  return (
    <div className="stepper">
      <span>{label}</span>
      <button aria-label={`Diminuir: ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>−</button>
      <b>{value}{unit}</b>
      <button aria-label={`Aumentar: ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>+</button>
    </div>
  );
}
