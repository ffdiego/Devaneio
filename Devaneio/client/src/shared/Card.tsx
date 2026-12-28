import { type ReactNode, useState } from 'react';
import { cardUrl } from './protocol';

const cardShape = 2 / 3;

/**
 * Carta 2:3. A imagem preenche a carta quando a forma dela é parecida; se cortar demais, aparece inteira,
 * com ela mesma desfocada atrás.
 */
export function Card({ card, faceDown = false, children }: { card?: string; faceDown?: boolean; children?: ReactNode }) {
  const [fits, setFits] = useState(true);
  return (
    <div className={`card${faceDown ? ' is-down' : ''}`}>
      <div className="card-turn">
        <div className="card-face">
          {card && !fits && <img className="card-haze" src={cardUrl(card)} alt="" />}
          {card && (
            <img
              className={fits ? 'fills' : ''}
              src={cardUrl(card)}
              alt=""
              draggable={false}
              onLoad={event => {
                const shape = event.currentTarget.naturalWidth / event.currentTarget.naturalHeight;
                setFits(Math.min(shape / cardShape, cardShape / shape) > .78);
              }}
            />
          )}
        </div>
        <CardBack />
      </div>
      {children}
    </div>
  );
}

function CardBack() {
  return (
    <div className="card-back">
      <svg viewBox="0 0 100 150" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
        <rect x="6" y="6" width="88" height="138" rx="5" />
        <rect x="10" y="10" width="80" height="130" rx="3" strokeWidth=".5" />
        {Array.from({ length: 24 }, (_, i) => <path key={i} d={i % 2 ? 'M50 40V28' : 'M50 41V22'} transform={`rotate(${i * 15} 50 75)`} />)}
        <circle cx="50" cy="75" r="30" />
        <path d="M26 75C36 60 64 60 74 75 64 90 36 90 26 75z" />
        <path d="M54 66a10 10 0 1 0 6 13A8.5 8.5 0 0 1 54 66z" fill="currentColor" />
        <path d="M50 14v5M50 131v5M18 18l4 4M82 18l-4 4M18 132l4-4M82 132l-4-4" />
      </svg>
    </div>
  );
}
