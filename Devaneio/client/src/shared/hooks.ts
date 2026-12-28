import { useEffect, useRef, useState } from 'react';
import type { GameView } from './protocol';

/** Tempo que falta. Conta a partir da duração enviada pelo servidor, então não depende do relógio do aparelho. */
export function useRemaining(view: GameView) {
  const read = () => view.remainingMs ?? 0;
  const [ms, setMs] = useState(read);
  useEffect(() => {
    if (view.remainingMs == null) return;
    const end = performance.now() + view.remainingMs;
    const tick = () => setMs(Math.max(0, end - performance.now()));
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [view]);
  return { seconds: Math.ceil(ms / 1000), fraction: view.totalMs ? Math.min(1, ms / view.totalMs) : 1, active: view.remainingMs != null };
}

/** Conta quantos dos instantes (ms) já passaram desde que o componente apareceu ou `key` mudou. */
export function useTimeline(times: number[], key: unknown = null) {
  const [progress, setProgress] = useState({ key, step: 0 });
  const plan = useRef(times);
  plan.current = times;
  useEffect(() => {
    const ids = plan.current.map((time, index) => setTimeout(() => setProgress({ key, step: index + 1 }), time));
    return () => ids.forEach(clearTimeout);
  }, [key]);
  return progress.key === key ? progress.step : 0;
}
