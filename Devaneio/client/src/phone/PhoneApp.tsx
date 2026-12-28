import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { Moon } from '../shared/Moon';
import { type Command, type Hello, type PlayerGameView, findPlayer } from '../shared/protocol';
import { useGameSocket } from '../shared/useGameSocket';
import { IconPicker, MyMedallion } from './IconPicker';
import { JoinForm } from './JoinForm';
import { LeaderMenu } from './LeaderMenu';
import { Lobby } from './Lobby';
import { NarratorTurn } from './NarratorTurn';
import { PlayTurn } from './PlayTurn';
import { Results } from './Results';
import { VoteTurn } from './VoteTurn';
import { Waiting } from './Waiting';
import { forgetSession, saveSession, tabSession } from './session';
import './phone.css';

export type Send = (command: Command) => void;

export function PhoneApp() {
  const [hello, setHello] = useState<Hello | null>(() => {
    const session = tabSession();
    return session && { type: 'resume', token: session.token };
  });
  const { view, status, notice, send } = useGameSocket<PlayerGameView>(hello, saveSession);

  // Uma sessão recusada é de uma sala que não existe mais.
  useEffect(() => { if (status === 'rejected' && hello?.type === 'resume') forgetSession(); }, [status, hello]);

  if (!view || status === 'rejected' || status === 'closed') {
    return <JoinForm connecting={status === 'connecting' || status === 'reconnecting'} notice={status === 'closed' ? 'Sem conexão com o servidor.' : notice} onEnter={setHello} />;
  }
  return <Game view={view} notice={notice} offline={status === 'reconnecting'} send={send} />;
}

function Game({ view, notice, offline, send }: { view: PlayerGameView; notice: string; offline: boolean; send: Send }) {
  const me = findPlayer(view, view.you.id)!;
  const turn = useMemo(() => turnOf(view, send), [view, send]);
  const isLeader = view.leaderId === me.id;
  return (
    <main className="phone">
      <header className="top">
        <MyMedallion view={view} send={send} />
        <b>{me.name}</b>
        {view.phase !== 'Lobby' && <span className="top-score">{me.score} {me.score === 1 ? 'ponto' : 'pontos'}</span>}
        {['Clue', 'Disguise', 'Vote'].includes(view.phase) && <Moon view={view} />}
        {isLeader && !['Lobby', 'Finished'].includes(view.phase) && <LeaderMenu send={send} />}
      </header>
      <AnimatePresence mode="wait">
        <motion.div key={turn.key} className="turn" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .25 }}>
          {turn.body}
        </motion.div>
      </AnimatePresence>
      {(notice || offline) && <p className="notice" role="alert">{offline ? 'Sem conexão. Tentando voltar…' : notice}</p>}
    </main>
  );
}

function turnOf(view: PlayerGameView, send: Send) {
  const narrator = findPlayer(view, view.narratorId);
  const narrating = view.narratorId === view.you.id;
  if (findPlayer(view, view.you.id)?.waiting) {
    return {
      key: 'latecomer',
      body: (
        <div className="waiting">
          <h2>Você entra na próxima rodada</h2>
          <p className="calm">Acompanhe esta pela tela e escolha seu ícone.</p>
          <IconPicker view={view} send={send} />
        </div>
      ),
    };
  }
  switch (view.phase) {
    case 'Lobby': return { key: 'lobby', body: <Lobby view={view} send={send} /> };
    case 'Clue':
      return narrating
        ? { key: `narrate-${view.round}`, body: <NarratorTurn view={view} send={send} /> }
        : { key: `dream-${view.round}-${view.narratorId}`, body: <Waiting player={narrator} title={`${narrator?.name} está sonhando`} hand={view.you.hand}>Enquanto isso, conheça suas cartas.</Waiting> };
    case 'Disguise':
      if (narrating) return { key: 'told', body: <Waiting player={narrator} title={`“${view.clue}”`} cards={view.you.played}>Agora os outros procuram cartas que combinem com a sua dica. Não entregue nada!</Waiting> };
      return view.you.played.length
        ? { key: 'played', body: <Waiting title="Carta entregue" cards={view.you.played}>Esperando os outros…</Waiting> }
        : { key: `play-${view.round}`, body: <PlayTurn view={view} send={send} /> };
    case 'Vote':
      if (narrating) return { key: 'judged', body: <Waiting player={narrator} title="Eles estão votando" cards={view.you.played}>Cara de paisagem: ninguém pode saber qual é a sua.</Waiting> };
      return view.you.vote != null
        ? { key: 'voted', body: <Waiting title={`Você votou na ${view.you.vote}`} cards={view.table.filter(card => card.number === view.you.vote).map(card => card.card)}>Esperando os outros…</Waiting> }
        : { key: `vote-${view.round}`, body: <VoteTurn view={view} send={send} /> };
    case 'Reveal':
    case 'Scores':
    case 'Finished': return { key: view.phase, body: <Results view={view} send={send} /> };
  }
}
