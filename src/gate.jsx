/* ЭКРАН КЛЮЧА — закрытый сайт (пункт владельца 28.11, п. 3; сервер — api/_lib/gate.js).

   Без аккаунта на устройстве — сначала ключ на весь экран. Ключ проверяет сервер: верный — он ставит пропуск (cookie,
   её JavaScript не видит), здесь остаётся только отметка «ключ введён» (ems-gate-ok), и сразу открывается регистрация.
   Есть аккаунт — ключ не спрашиваем: при запуске сессия сама получает пропуск. «У меня есть аккаунт» — вход без ключа.
   Сервер ответил «закрыто» (403, X-Inflatia-Closed) на любой запрос — пропуск пропал или устарел: снова экран ключа.
   Ключ не хранится ни здесь, ни в сборке. */
import React, { lazy, Suspense, useEffect, useState } from 'react';

// форма ключа и окно входа — ленивыми чанками: тому, у кого есть аккаунт или ключ уже введён, они не нужны (src/gate-screen.jsx)
const GateScreen = lazy(() => import('./gate-screen.jsx'));
const AuthModal = lazy(() => import('./account.jsx').then((m) => ({ default: m.AuthModal })));
export const GATE_FLAG = 'ems-gate-ok';
const flagged = () => { try { return localStorage.getItem(GATE_FLAG) === '1'; } catch { return false; } };
const setFlag = (on) => { try { if (on) localStorage.setItem(GATE_FLAG, '1'); else localStorage.removeItem(GATE_FLAG); } catch { /* приватный режим */ } };
// аккаунт на устройстве — то же правило, что loadAccount в src/account.jsx (сам модуль аккаунта первому экрану не нужен)
const savedAccount = () => { try { const a = JSON.parse(localStorage.getItem('ems-account') || 'null'); return a && a.token && a.login ? a : null; } catch { return null; } };

// любой ответ API «закрыто» — событие для экрана ключа
let watching = false;
function watchClosed() {
  if (watching || typeof window === 'undefined' || typeof window.fetch !== 'function') return;
  watching = true;
  const orig = window.fetch.bind(window);
  window.fetch = async (...args) => {
    const r = await orig(...args);
    try { if (r && r.status === 403 && r.headers && r.headers.get('X-Inflatia-Closed') === '1') window.dispatchEvent(new Event('inflatia:closed')); } catch { /* ответ без заголовков */ }
    return r;
  };
}
async function postGate(body) {
  const r = await fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ action: 'gate', ...body }) });
  let data = {}; try { data = await r.json(); } catch { /* пустой ответ */ }
  return { status: r.status, data };
}
const checkKey = async (key) => { const r = await postGate({ key }); if (r.status === 200 && r.data && r.data.ok) setFlag(true); return r; };
// пока форма ключа грузится — пустой лист той же бумаги, а не сайт под ним
const GATE_WAIT = <div aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: 150, background: 'var(--ds-paper, #FFF8EE)' }} />;

export function SiteGate({ children }) {
  const [open, setOpen] = useState(() => !!savedAccount() || flagged());
  const [auth, setAuth] = useState(null); // 'register' — сразу после ключа; 'login' — «у меня есть аккаунт»
  useEffect(() => {
    watchClosed();
    // аккаунт на устройстве: пропуск по сессии — ключ не нужен (у кого есть аккаунт, ключ не требуется)
    const a = savedAccount();
    if (a && a.token) postGate({ token: a.token }).catch(() => { /* нет сети — попробуем при следующем запуске */ });
    const onClosed = () => { setFlag(false); if (!savedAccount()) setOpen(false); };
    window.addEventListener('inflatia:closed', onClosed);
    return () => window.removeEventListener('inflatia:closed', onClosed);
  }, []);
  const modal = auth && (
    <Suspense fallback={null}>
      <AuthModal startTab={auth} reason={auth === 'register' ? 'Ключ принят. Заведите аккаунт — с ним ключ больше не понадобится.' : undefined}
        onClose={() => setAuth(null)} onDone={() => { setAuth(null); setOpen(true); }} />
    </Suspense>
  );
  if (!open) return <><Suspense fallback={GATE_WAIT}><GateScreen check={checkKey} onOpen={() => { setOpen(true); setAuth('register'); }} onLogin={() => setAuth('login')} /></Suspense>{modal}</>;
  return <>{children}{modal}</>;
}
