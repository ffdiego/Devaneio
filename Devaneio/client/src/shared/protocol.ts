/** Espelho de `Domain/GameView.cs`: tudo o que o servidor envia, e o que os celulares podem pedir. */

export type Phase = 'Lobby' | 'Clue' | 'Disguise' | 'Vote' | 'Reveal' | 'Scores' | 'Finished';
export type GainReason = 'ClueLanded' | 'FoundNarrator' | 'ClueFailed' | 'Deceived';

export interface Player {
  id: string;
  name: string;
  icon: string;
  score: number;
  away: boolean;
  ready: boolean;
  /** Chegou no meio da rodada e joga a partir da próxima. */
  waiting: boolean;
}

export interface Pack { id: string; count: number; selected: boolean }
export interface Gain { playerId: string; reason: GainReason; points: number }
export interface CardTruth { ownerId: string; isNarrator: boolean; voterIds: string[] }
/** `truth` é nulo até a carta ser revelada. */
export interface TableCard { number: number; card: string; truth: CardTruth | null }

export interface GameView {
  phase: Phase;
  players: Player[];
  leaderId: string | null;
  narratorId: string | null;
  round: number;
  clue: string;
  targetScore: number;
  thinkSeconds: number;
  packs: Pack[];
  startProblem: string | null;
  remainingMs: number | null;
  totalMs: number | null;
  table: TableCard[];
  revealing: number | null;
  revealed: number;
  gains: Gain[];
}

export interface You {
  id: string;
  hand: string[];
  cardsToPlay: number;
  played: string[];
  vote: number | null;
  canChooseIcon: boolean;
}
export interface PlayerGameView extends GameView { you: You }

export type Hello = { type: 'screen' } | { type: 'join'; name: string } | { type: 'resume'; token: string };

export type Command =
  | { type: 'icon'; icon: string }
  | { type: 'configure'; targetScore: number; thinkSeconds: number; packs: string[] }
  | { type: 'start' }
  | { type: 'clue'; card: string; clue: string }
  | { type: 'play'; cards: string[] }
  | { type: 'vote'; number: number }
  | { type: 'skip'; phase: Phase; revealed: number }
  | { type: 'restart' }
  | { type: 'finish' };

export type ServerMessage<View extends GameView> =
  | { type: 'state'; state: View; joinHost?: string | null }
  | { type: 'session'; token: string; name: string }
  | { type: 'notice'; message: string }
  | { type: 'rejected'; message: string };

export const cardUrl = (card: string) => `/packs/${card.split('/').map(encodeURIComponent).join('/')}`;
export const findPlayer = (view: GameView, id: string | null) => view.players.find(player => player.id === id);

/** Posição de cada um: empate divide a posição e pula a seguinte (1, 2, 2, 4). */
export function ranking(players: Player[]) {
  return [...players]
    .sort((a, b) => b.score - a.score)
    .map(player => ({ player, rank: 1 + players.filter(other => other.score > player.score).length }));
}
