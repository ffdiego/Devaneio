import { AnimatePresence, motion } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import { Medallion } from '../shared/Medallion';
import type { GameView } from '../shared/protocol';
import { findPlayer } from '../shared/protocol';
import { Rings } from './Rings';

/** O QR code precisa do endereço da máquina na rede: `localhost` só existe para ela mesma. */
function joinUrl(joinHost: string | null) {
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const host = isLocal && joinHost ? joinHost : location.hostname;
  return `${location.protocol}//${host}${location.port ? `:${location.port}` : ''}/jogar`;
}

export function Lobby({ view, joinHost }: { view: GameView; joinHost: string | null }) {
  const url = joinUrl(joinHost);
  const leader = findPlayer(view, view.leaderId);
  const packs = view.packs.filter(pack => pack.selected);
  return (
    <div className="lobby">
      <section className="lobby-invite">
        <h1>Devaneio</h1>
        <p>Aponte a câmera para entrar</p>
        <div className="qr"><QRCodeSVG value={url} size={512} marginSize={2} bgColor="#f6ecd2" fgColor="#08191d" /></div>
        <p className="lobby-url">{url.replace(/^https?:\/\//, '')}</p>
      </section>
      <section className="circle">
        <Rings />
        <AnimatePresence>
          {view.players.map((player, index) => {
            const angle = (index / view.players.length) * Math.PI * 2 - Math.PI / 2;
            return (
              <motion.div
                key={player.id}
                className="seat"
                initial={{ opacity: 0, scale: .2, left: '50%', top: '50%' }}
                animate={{ opacity: 1, scale: 1, left: `${50 + 39 * Math.cos(angle)}%`, top: `${50 + 39 * Math.sin(angle)}%` }}
                exit={{ opacity: 0, scale: .2 }}
                transition={{ type: 'spring', stiffness: 60, damping: 14 }}
              >
                <motion.span key={player.icon} initial={{ rotateY: 180 }} animate={{ rotateY: 0 }} transition={{ duration: .6 }}><Medallion player={player} /></motion.span>
                <b>{player.name}</b>
              </motion.div>
            );
          })}
        </AnimatePresence>
        <div className="circle-heart">
          {leader && !view.startProblem && <p><b>{leader.name}</b> pode começar</p>}
          {leader && view.startProblem && <p>{view.startProblem}</p>}
          {!leader && <p>{view.packs.length ? 'O círculo está vazio' : view.startProblem}</p>}
          {packs.length > 0 && <small>{packs.map(pack => pack.id).join(' · ')}</small>}
        </div>
      </section>
    </div>
  );
}
