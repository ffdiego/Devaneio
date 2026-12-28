import { AnimatePresence, motion } from 'motion/react';
import { Card } from '../shared/Card';
import { useTimeline } from '../shared/hooks';
import { Medallion } from '../shared/Medallion';
import type { CardTruth, GameView, TableCard } from '../shared/protocol';
import { findPlayer } from '../shared/protocol';
import { Clue } from './Dream';

const glide = { type: 'spring', stiffness: 90, damping: 18 } as const;

/** As cartas numeradas, da votação ao fim da revelação. A que está sendo revelada sai da mesa e vai ao centro. */
export function CardTable({ view }: { view: GameView }) {
  const dealt = useTimeline(view.table.map((_, i) => 500 + i * 180));
  const spotlight = view.table.find(card => card.number === view.revealing);
  const columns = view.table.length <= 6 ? view.table.length : Math.ceil(view.table.length / 2);
  return (
    <div className={`table${view.phase === 'Reveal' ? ' is-revealing' : ''}`}>
      <Clue view={view} />
      <div className="grid" style={{ gridTemplateColumns: `repeat(${columns}, auto)` }} data-rows={view.table.length <= 6 ? 1 : 2} data-few={view.table.length <= 4 || undefined}>
        {view.table.map((card, index) => (
          <div key={card.number} className="place">
            {card !== spotlight && (
              <motion.div layoutId={`card-${card.number}`} transition={glide}>
                <motion.div initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: index * .12 }}>
                  <Card card={card.card} faceDown={dealt <= index}>
                    {card.truth ? <Told view={view} truth={card.truth} /> : <span className="number">{card.number}</span>}
                  </Card>
                </motion.div>
              </motion.div>
            )}
          </div>
        ))}
      </div>
      {view.phase === 'Vote' && (
        <footer className="voters">
          {view.players.filter(player => player.id !== view.narratorId && !player.waiting).map(player => (
            <span key={player.id} className={player.ready ? 'has-voted' : ''}><Medallion player={player} lit={player.ready} /></span>
          ))}
          <p>Qual é a carta do sonho? Votem pelo celular</p>
        </footer>
      )}
      <AnimatePresence>
        {spotlight?.truth && <Spotlight key={spotlight.number} view={view} card={spotlight} truth={spotlight.truth} />}
      </AnimatePresence>
    </div>
  );
}

/** Carta já revelada, de volta à mesa: de quem era e quem caiu nela. */
function Told({ view, truth }: { view: GameView; truth: CardTruth }) {
  const owner = findPlayer(view, truth.ownerId);
  return (
    <div className="told">
      {owner && <Medallion player={owner} lit={truth.isNarrator} />}
      <span>{truth.voterIds.map(id => findPlayer(view, id)).map(voter => voter && <Medallion key={voter.id} player={voter} />)}</span>
    </div>
  );
}

/**
 * A revelação de uma carta: ela vem ao centro, os votos caem um a um e só então aparece de quem era.
 * O ritmo cabe nos tempos do servidor (`Pacing`): 4 s, 8 s para o narrador, mais 0,8 s por voto.
 */
function Spotlight({ view, card, truth }: { view: GameView; card: TableCard; truth: CardTruth }) {
  const votes = truth.voterIds.length;
  const afterVotes = 1000 + votes * 800;
  const step = useTimeline([...truth.voterIds.map((_, i) => 1000 + i * 800), afterVotes + (truth.isNarrator ? 900 : 300)], card.number);
  const owned = step > votes;
  const owner = findPlayer(view, truth.ownerId);
  const voters = view.players.filter(player => !player.waiting).length - 1;
  return (
    <motion.div className={`spotlight${truth.isNarrator ? ' is-narrator' : ''}${owned ? ' is-owned' : ''}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .4 }}>
      {truth.isNarrator && <div className="rays" />}
      <motion.div className="spotlight-card" layoutId={`card-${card.number}`} transition={glide}>
        <Card card={card.card}><span className="number">{card.number}</span></Card>
      </motion.div>
      <div className="spotlight-side">
        <div className="votes">
          {votes === 0 && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .9 }}>Ninguém votou nesta</motion.p>}
          {truth.voterIds.slice(0, step).map(id => findPlayer(view, id)).map(voter => voter && (
            <motion.div key={voter.id} className="vote" initial={{ scale: 3.5, opacity: 0, rotate: -25 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 17 }}>
              <Medallion player={voter} /><b>{voter.name}</b>
            </motion.div>
          ))}
        </div>
        {owned && owner && (
          <motion.div className="owner" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6 }}>
            <Medallion player={owner} lit />
            <div>
              <p>{truth.isNarrator ? 'O sonho era de' : 'Carta de'}</p>
              <h2>{owner.name}</h2>
              {truth.isNarrator && <p className="verdict">{votes === 0 ? 'Ninguém encontrou' : votes === voters ? 'Todo mundo encontrou' : `${votes} de ${voters} encontraram`}</p>}
            </div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
