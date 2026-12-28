import { useState } from 'react';
import type { Hello } from '../shared/protocol';
import { deviceSession } from './session';

export function JoinForm({ connecting, notice, onEnter }: { connecting: boolean; notice: string; onEnter: (hello: Hello) => void }) {
  const [name, setName] = useState('');
  const known = deviceSession();
  return (
    <main className="phone join">
      <h1>Devaneio</h1>
      <form onSubmit={event => { event.preventDefault(); if (name.trim()) onEnter({ type: 'join', name: name.trim() }); }}>
        <label htmlFor="name">Como você se chama?</label>
        <input id="name" value={name} onChange={event => setName(event.target.value)} maxLength={20} autoComplete="off" enterKeyHint="go" />
        <button className="main" disabled={connecting || !name.trim()}>{connecting ? 'Entrando…' : 'Entrar no sonho'}</button>
      </form>
      {known && !connecting && <button className="quiet" onClick={() => onEnter({ type: 'resume', token: known.token })}>Voltar como {known.name}</button>}
      {notice && <p className="notice" role="alert">{notice}</p>}
    </main>
  );
}
