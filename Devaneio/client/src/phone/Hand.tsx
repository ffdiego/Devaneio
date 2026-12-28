import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Card } from '../shared/Card';
import { cardUrl } from '../shared/protocol';

export interface HandCard { card: string; number?: number; note?: string; locked?: boolean }

interface HandProps {
  cards: HandCard[];
  chosen?: string[];
  /** Sem isto, as cartas só podem ser vistas. */
  onToggle?: (card: string) => void;
  action?: string;
}

/** Cartas em miniatura; um toque abre a imagem inteira, e é lá que se escolhe. */
export function Hand({ cards, chosen = [], onToggle, action = 'Escolher esta' }: HandProps) {
  const [open, setOpen] = useState<number | null>(null);
  const current = open == null ? undefined : cards[open];
  const isChosen = !!current && chosen.includes(current.card);
  const turn = (step: number) => setOpen(index => (index! + step + cards.length) % cards.length);
  return (
    <>
      <div className="hand">
        {cards.map((item, index) => (
          <button key={item.card} className={chosen.includes(item.card) ? 'is-chosen' : ''} onClick={() => setOpen(index)} aria-label={`Ver carta ${item.number ?? index + 1}`}>
            <Card card={item.card}>
              {item.number != null && <span className="tag">{item.number}</span>}
              {item.note && <span className="note">{item.note}</span>}
            </Card>
          </button>
        ))}
      </div>
      <AnimatePresence>
        {current && (
          <motion.div className="viewer" role="dialog" aria-modal="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div
              key={current.card}
              className="viewer-image"
              initial={{ scale: .9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={.4}
              onDragEnd={(_, info) => { if (Math.abs(info.offset.x) > 60) turn(info.offset.x < 0 ? 1 : -1); }}
            >
              <img src={cardUrl(current.card)} alt="" draggable={false} />
              {current.number != null && <span className="tag">{current.number}</span>}
            </motion.div>
            <div className="viewer-actions">
              <button className="round" aria-label="Carta anterior" onClick={() => turn(-1)}>‹</button>
              {onToggle && !current.locked
                ? <button className="main" onClick={() => { onToggle(current.card); setOpen(null); }}>{isChosen ? 'Tirar escolha' : action}</button>
                : <button className="quiet" onClick={() => setOpen(null)}>{current.note ?? 'Fechar'}</button>}
              <button className="round" aria-label="Próxima carta" onClick={() => turn(1)}>›</button>
            </div>
            <button className="viewer-close" onClick={() => setOpen(null)}>Voltar às cartas</button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
