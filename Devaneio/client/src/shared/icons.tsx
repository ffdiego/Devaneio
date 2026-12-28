import type { ReactNode } from 'react';

interface IconArt { label: string; color: string; art: ReactNode }

/** Ícones dos jogadores. As chaves são as de `GameRules.Icons`, no servidor. Desenho em 48 × 48, na cor do jogador. */
export const icons: Record<string, IconArt> = {
  moon: { label: 'Lua', color: '#f6ecd2', art: <><path d="M29 6a18 18 0 1 0 13 26A15.5 15.5 0 0 1 29 6z" fill="currentColor" /><path d="M37 10v8M33 14h8" /></> },
  sun: { label: 'Sol', color: '#ffbe3d', art: <><circle cx="24" cy="24" r="9" fill="currentColor" /><path d="M24 3v7M24 38v7M3 24h7M38 24h7M9 9l5 5M34 34l5 5M39 9l-5 5M14 34l-5 5" /></> },
  eye: { label: 'Olho', color: '#55dcc8', art: <><path d="M4 27C12 15 36 15 44 27 36 39 12 39 4 27z" /><circle cx="24" cy="27" r="6.5" fill="currentColor" /><path d="M24 11V4M13 13l-3-6M35 13l3-6" /></> },
  moth: { label: 'Mariposa', color: '#c6a4ff', art: <><path d="M24 17C18 6 5 6 5 14c0 8 8 12 19 12 11 0 19-4 19-12 0-8-13-8-19 3z" fill="currentColor" /><path d="M23 27c-9 0-14 5-12 11 3 5 11 1 13-6 2 7 10 11 13 6 2-6-3-11-12-11M24 14v22M24 14l-5-9M24 14l5-9" /></> },
  key: { label: 'Chave', color: '#f0a05a', art: <><circle cx="24" cy="13" r="8.5" /><circle cx="24" cy="13" r="2.5" fill="currentColor" /><path d="M24 22v22M24 43h9M24 35h7" /></> },
  serpent: { label: 'Serpente', color: '#76d86d', art: <><path d="M12 39c7 6 23 5 23-4S13 28 13 19 23 8 31 11" strokeWidth="5" /><circle cx="33" cy="11.5" r="4" fill="currentColor" /><path d="M38 12l5-2M38 13l5 2" strokeWidth="2" /></> },
  crystal: { label: 'Cristal', color: '#86bcff', art: <><path d="M24 3l12 13-5 28H17l-5-28z" /><path d="M24 3v41l-7-28zM12 16h24" fill="currentColor" strokeWidth="2" /></> },
  mushroom: { label: 'Cogumelo', color: '#ff7a6b', art: <><path d="M5 26C5 13 13 5 24 5s19 8 19 21z" fill="currentColor" /><path d="M19 27c0 8-1 12-3 16h16c-2-4-3-8-3-16" /></> },
  hourglass: { label: 'Ampulheta', color: '#cfdc58', art: <><path d="M11 5h26M11 43h26M15 5c0 11 9 13 9 19s-9 8-9 19M33 5c0 11-9 13-9 19s9 8 9 19" /><path d="M18 42c0-7 6-8 6-12 0 4 6 5 6 12zM19 14h10l-5 7z" fill="currentColor" strokeWidth="1" /></> },
  cat: { label: 'Gato', color: '#ff9fce', art: <><path d="M8 6l9 8c4-1.5 10-1.5 14 0l9-8v20c0 10-7 16-16 16S8 36 8 26z" /><path d="M17 21v7M31 21v7" strokeWidth="4.5" /><path d="M22 33h4l-2 2z" fill="currentColor" /></> },
  star: { label: 'Estrela', color: '#e8f6ff', art: <><path d="M24 3l5 16 16 5-16 5-5 16-5-16-16-5 16-5z" fill="currentColor" /><path d="M10 10l4 4M38 10l-4 4M10 38l4-4M38 38l-4-4" /></> },
  flame: { label: 'Chama', color: '#ff6238', art: <><path d="M25 3c2 10 13 14 13 26a14 14 0 0 1-28 0c0-6 4-9 6-14 2 2 3 4 3 7 4-4 7-10 6-19z" /><path d="M25 25c1 4 5 5 5 9a6 6 0 0 1-12 0c0-4 5-5 7-9z" fill="currentColor" /></> },
};

export const iconColor = (icon: string) => icons[icon]?.color ?? '#f6ecd2';

export function Icon({ name }: { name: string }) {
  const icon = icons[name];
  return (
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" color={iconColor(name)} aria-hidden="true">
      {icon?.art}
    </svg>
  );
}
