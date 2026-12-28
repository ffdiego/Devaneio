import { useState } from 'react';
import type { Send } from './PhoneApp';

/** Reiniciar e encerrar ficam a dois toques de distância, para não acontecerem sem querer. */
export function LeaderMenu({ send }: { send: Send }) {
  const [open, setOpen] = useState(false);
  const run = (type: 'restart' | 'finish') => { send({ type }); setOpen(false); };
  return (
    <>
      <button className="dots" aria-label="Opções da partida" onClick={() => setOpen(true)}>•••</button>
      {open && (
        <div className="sheet" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" onClick={event => event.stopPropagation()}>
            <button className="quiet" onClick={() => run('finish')}>Encerrar partida<small>Vai ao final com os pontos até aqui</small></button>
            <button className="quiet" onClick={() => run('restart')}>Voltar à sala<small>Zera tudo e abre para mais gente</small></button>
            <button className="main" onClick={() => setOpen(false)}>Continuar jogando</button>
          </div>
        </div>
      )}
    </>
  );
}
