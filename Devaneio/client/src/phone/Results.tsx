import { Medallion } from '../shared/Medallion';
import { type GainReason, type PlayerGameView, findPlayer, ranking } from '../shared/protocol';
import type { Send } from './PhoneApp';

const explain: Record<GainReason, (points: number) => string> = {
  ClueLanded: () => 'Sua dica ficou na medida',
  FoundNarrator: () => 'Você achou a carta do narrador',
  ClueFailed: () => 'A dica do narrador falhou',
  Deceived: points => (points === 1 ? 'Uma pessoa caiu na sua carta' : `${points} pessoas caíram na sua carta`),
};

/** Durante a revelação e o placar, a atenção é da tela: o celular só resume e deixa quem lidera pular a espera. */
export function Results({ view, send }: { view: PlayerGameView; send: Send }) {
  const isLeader = view.leaderId === view.you.id;
  const place = ranking(view.players).find(({ player }) => player.id === view.you.id)!;
  const gains = view.gains.filter(gain => gain.playerId === view.you.id);
  const skip = () => send({ type: 'skip', phase: view.phase, revealed: view.revealed });

  if (view.phase === 'Reveal') {
    return (
      <div className="waiting">
        <Medallion player={place.player} lit />
        <h2>Olhe para a tela</h2>
        <p className="calm">As cartas estão se revelando.</p>
        {isLeader && <button className="quiet" onClick={skip}>Próxima carta</button>}
      </div>
    );
  }
  if (view.phase === 'Scores') {
    const total = gains.reduce((sum, gain) => sum + gain.points, 0);
    return (
      <div className="waiting">
        <strong className="points">+{total}</strong>
        <ul>{gains.map(gain => <li key={gain.reason}><b>+{gain.points}</b> {explain[gain.reason](gain.points)}</li>)}</ul>
        {!gains.length && <p className="calm">Nada desta vez. O próximo sonho é outro.</p>}
        <p className="calm">Você está em {place.rank}º, com {place.player.score}.</p>
        {isLeader && <button className="quiet" onClick={skip}>Continuar</button>}
      </div>
    );
  }
  return (
    <div className="waiting">
      <Medallion player={place.player} lit />
      <h2>{place.rank === 1 ? 'Você venceu!' : `${place.rank}º lugar`}</h2>
      <p className="calm">{place.player.score} pontos</p>
      {isLeader ? <button className="main" onClick={() => send({ type: 'restart' })}>Nova partida</button> : <p className="calm">{findPlayer(view, view.leaderId)?.name} pode abrir uma nova partida.</p>}
    </div>
  );
}
