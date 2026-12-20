import { dsThemeId } from './ds-tokens.js';
/* ЭКРАН КЛЮЧА — сама форма (src/gate.jsx решает, когда её показать). Отдельным файлом: поле пароля живёт в модуле
   аккаунта (src/account.jsx, ~50 КБ), и у всех, кому ключ не нужен, он не попадает в первый экран (бюджет 600 КБ JS,
   e2e/app.e2e.js). Проверку ключа (запрос к серверу) передаёт check. */
import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { DsRoot, Button } from './ds.jsx';
import { PasswordField } from './account.jsx';

export const GATE_CSS = `
  .gt { position: fixed; inset: 0; z-index: 150; display: grid; place-items: center; padding: 16px; background: var(--ds-paper); overflow: auto; }
  .gt-card { width: 100%; max-width: 400px; padding: 26px 22px 22px; border-radius: 24px; background: var(--ds-card); border: 1px solid var(--ds-rule2);
    box-shadow: 0 24px 60px -32px var(--ds-shade, rgba(0,0,0,.35)); animation: gt-in .35s cubic-bezier(.2,.9,.3,1.1); }
  @keyframes gt-in { from { opacity: 0; transform: translateY(10px) scale(.98); } }
  .gt-lock { width: 54px; height: 54px; border-radius: 18px; display: grid; place-items: center; margin-bottom: 14px; color: var(--u-ink, #8A4B12);
    background: color-mix(in srgb, var(--u, #C8702A) 14%, var(--ds-card)); }
  .gt-title { font: 800 24px/1.2 var(--ds-head, var(--ds-sans)); color: var(--ds-ink); margin: 0 0 6px; }
  .gt-sub { font: 15px/1.45 var(--ds-sans); color: var(--ds-ink2); margin: 0 0 18px; }
  .gt-err { margin-top: 10px; font: 600 14px var(--ds-sans); color: var(--ds-bad); }
  .gt-or { margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--ds-rule2); text-align: center; }
  .gt-link { background: none; border: 0; padding: 6px; font: 600 15px var(--ds-sans); color: var(--u-ink, #8A4B12); cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
  @media (prefers-reduced-motion: reduce) { .gt-card { animation: none; } }
`;

export default function GateScreen({ check, onOpen, onLogin }) {
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!key.trim() || busy) return;
    setBusy(true); setError('');
    try {
      const r = await check(key.trim());
      if (r.status === 200 && r.data && r.data.ok) { onOpen(); return; }
      setError(r.status === 429 ? (r.data.error || 'Слишком много попыток — попробуйте позже') : (r.data && r.data.error) || 'Неверный ключ');
    } catch { setError('Нет связи с сервером — попробуйте ещё раз'); }
    setBusy(false);
  };
  return (
    <DsRoot theme={dsThemeId()} className="gt" data-testid="site-gate">
      <style>{GATE_CSS}</style>
      <form className="gt-card" onSubmit={submit} aria-labelledby="gt-title">
        <div className="gt-lock" aria-hidden="true"><Lock size={26} /></div>
        <h1 className="gt-title" id="gt-title">Инфляция — закрытый доступ</h1>
        <p className="gt-sub">Сайт открыт только по приглашению. Введите ключ входа — после него можно завести аккаунт.</p>
        <PasswordField label="Ключ входа" value={key} onChange={(v) => { setKey(v); setError(''); }} mode="login" />
        {error && <div className="gt-err" role="alert" data-testid="gate-error">{error}</div>}
        <div style={{ marginTop: 14 }}><Button wide type="submit" disabled={!key.trim() || busy} data-testid="gate-submit">{busy ? 'Проверяем…' : 'Войти'}</Button></div>
        <div className="gt-or"><button type="button" className="gt-link" data-testid="gate-login" onClick={onLogin}>У меня есть аккаунт — войти</button></div>
      </form>
    </DsRoot>
  );
}
