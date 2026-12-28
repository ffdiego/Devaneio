import type { Session } from '../shared/useGameSocket';

const key = 'devaneio';
const read = (storage: () => Storage): Session | null => {
  try { return JSON.parse(storage().getItem(key) ?? 'null') as Session | null; } catch { return null; }
};

/** Sessão desta aba: uma recarga volta direto ao jogo. */
export const tabSession = () => read(() => sessionStorage);
/** Sessão deste aparelho: numa aba nova, a volta é oferecida, porque outra pessoa pode estar com o celular. */
export const deviceSession = () => read(() => localStorage);

export function saveSession(session: Session) {
  // Em navegação privada o armazenamento pode falhar; o jogo segue, só sem sobreviver a recargas.
  try { for (const storage of [sessionStorage, localStorage]) storage.setItem(key, JSON.stringify(session)); } catch { /* segue sem salvar */ }
}
export function forgetSession() {
  try { for (const storage of [sessionStorage, localStorage]) storage.removeItem(key); } catch { /* nada a limpar */ }
}
