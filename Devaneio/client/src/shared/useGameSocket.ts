import { useEffect, useRef, useState } from 'react';
import type { Command, GameView, Hello, ServerMessage } from './protocol';

export type Status = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed' | 'rejected';
export interface Session { token: string; name: string }

/**
 * Conexão com o servidor. `hello` é a primeira mensagem; enquanto for nulo, nada é aberto.
 * Volta sozinha sempre que cair: a da tela, sempre; a de um celular, depois que o servidor lhe entrega uma sessão.
 */
export function useGameSocket<View extends GameView>(hello: Hello | null, onSession?: (session: Session) => void) {
  const [view, setView] = useState<View | null>(null);
  const [joinHost, setJoinHost] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [notice, setNotice] = useState('');
  const socket = useRef<WebSocket | null>(null);
  const saveSession = useRef(onSession);
  saveSession.current = onSession;

  useEffect(() => {
    if (!hello) return;
    let finished = false;
    let token = hello.type === 'resume' ? hello.token : null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let hiddenAt = 0;
    setView(null);
    setNotice('');
    setStatus('connecting');

    function connect() {
      clearTimeout(retry);
      const previous = socket.current;
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws`);
      socket.current = ws;
      previous?.close();
      const isCurrent = () => !finished && socket.current === ws;
      ws.onopen = () => { if (isCurrent()) ws.send(JSON.stringify(token ? { type: 'resume', token } : hello)); };
      ws.onmessage = event => {
        if (!isCurrent()) return;
        const message = JSON.parse(event.data) as ServerMessage<View>;
        switch (message.type) {
          case 'session':
            token = message.token;
            saveSession.current?.({ token, name: message.name });
            break;
          case 'state':
            setView(message.state);
            setJoinHost(message.joinHost ?? null);
            setStatus('open');
            break;
          case 'notice':
            setNotice(message.message);
            break;
          case 'rejected':
            finished = true;
            setNotice(message.message);
            setStatus('rejected');
        }
      };
      ws.onclose = () => {
        if (!isCurrent()) return;
        if (!token && hello!.type !== 'screen') { setStatus('closed'); return; }
        setStatus('reconnecting');
        retry = setTimeout(connect, 1000);
      };
    }

    // Ao desbloquear o celular, a conexão antiga pode parecer aberta sem estar: troca por uma nova.
    const onVisibility = () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (!finished && token && (Date.now() - hiddenAt > 3000 || socket.current!.readyState > WebSocket.OPEN)) connect();
    };
    const onOnline = () => { if (!finished && token) connect(); };
    document.addEventListener('visibilitychange', onVisibility);
    addEventListener('online', onOnline);
    connect();
    return () => {
      finished = true;
      clearTimeout(retry);
      document.removeEventListener('visibilitychange', onVisibility);
      removeEventListener('online', onOnline);
      socket.current?.close();
    };
  }, [hello]);

  const send = (command: Command) => {
    if (socket.current?.readyState !== WebSocket.OPEN) return;
    setNotice('');
    socket.current.send(JSON.stringify(command));
  };
  return { view, joinHost, status, notice, send };
}
