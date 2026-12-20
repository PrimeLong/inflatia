import React, { useState } from 'react';
import { Audio } from './MacroSimulator.jsx';
import { Button, Heading } from './ds.jsx';
import { Mascot } from './mascot.jsx';
import { endGuest } from './lib/guest.js';
import { track } from './lib/client.js';
import { authenticate, RecoveryCodeView, StorageWarning, NameRefused, ConsentBox, ParentStep, consentsReady, BirthYearField, birthYearOf, PasswordField, passwordLongEnough } from './account.jsx';
import { validBirthYear, needsParent } from './lib/age.js';
import { RUDE_NAME } from './lib/moderation.js';

/* Форма регистрации, входа или восстановления. После регистрации и восстановления
   показываем код восстановления — почты у игры нет, без кода забытый пароль не вернуть. */
export default function AuthForm({ Top, applyPlan, mode, go, plan, onCancel = null }) {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [consents, setConsents] = useState({});
  const [year, setYear] = useState('');
  const [parentStep, setParentStep] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [shown, setShown] = useState(null);
  const finish = () => {
    if (mode === 'register' && plan.minutes) applyPlan(plan);
    if (mode === 'register') track('register_done');
    // аккаунт уже сохранён и забрал прогресс гостя (тот же playerId) — гостем больше не считаем
    endGuest();
    window.dispatchEvent(new Event('ems-account-ready'));
  };
  const kidYear = mode === 'register' && validBirthYear(birthYearOf(year)) && needsParent(birthYearOf(year));
  const submit = async (e) => {
    e.preventDefault();
    // до 14 лет — сначала отдельный шаг «Подтверждение родителя»
    if (kidYear && !parentStep) { setParentStep(true); window.scrollTo(0, 0); return; }
    setBusy(true); setError('');
    try {
      const r = await authenticate(mode, { login, password, name, code, consents, birthYear: birthYearOf(year) });
      Audio.play('up');
      if (r.recoveryCode) setShown(r); else finish();
    } catch (err) { setError(err.message); Audio.play('down'); setBusy(false); }
  };
  if (shown) {
    return (
      <div className="wl" data-testid="welcome-code">
        <Top />
        <div className="wl-body">
          <Heading level={2} title="Сохраните код восстановления" style={{ marginBottom: 12 }} />
          {shown.storage === 'memory' && <StorageWarning />}
          <RecoveryCodeView code={shown.recoveryCode} onDone={finish} login={(shown.profile || {}).login || login.trim().toLowerCase()} />
        </div>
      </div>
    );
  }
  const title = { register: 'Создайте аккаунт', login: 'Вход', recover: 'Новый пароль по коду' }[mode];
  const canSubmit = login.trim().length >= 3 && passwordLongEnough(password, mode) && (mode !== 'recover' || code.replace(/[^A-Za-z0-9]/g, '').length >= 12)
    && (mode !== 'register' || (validBirthYear(birthYearOf(year)) && consents.page && consents.pd && (!parentStep || consentsReady(consents, birthYearOf(year)))));
  return (
    <div className="wl" data-testid={parentStep ? 'welcome-parent' : `welcome-${mode}`}>
      <Top onBack={() => (parentStep ? setParentStep(false) : onCancel && mode === 'register' ? onCancel() : go(mode === 'register' ? 'goal' : mode === 'recover' ? 'login' : 'hello'))} />
      <form className="wl-body" onSubmit={submit}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <Mascot mood={mode === 'register' ? 'joy' : 'hello'} size={52} />
          <Heading level={1} eyebrow={mode === 'register' ? (onCancel ? 'Сохраните прогресс' : 'Шаг 2 из 2') : 'Аккаунт'} title={parentStep ? 'Подтверждение родителя' : title} />
        </div>
        {parentStep ? <ParentStep value={consents} set={setConsents} /> : (<>
          {mode === 'register' && <div className="ds-sub" style={{ fontSize: 14.5, lineHeight: 1.5, marginBottom: 14 }}>Прогресс, серия и опыт хранятся в аккаунте — войдите на другом устройстве, и всё будет там.</div>}
          {mode === 'recover' && <div className="ds-sub" style={{ fontSize: 14.5, lineHeight: 1.5, marginBottom: 14 }}>Логин, код восстановления из регистрации и новый пароль.</div>}
          <label className="ds-label">Логин
            <input className="ds-field" value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoCapitalize="none" placeholder="латиница, цифры, _" />
          </label>
          {mode === 'recover' && (
            <label className="ds-label">Код восстановления
              <input className="ds-field" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoCapitalize="characters" placeholder="XXXX-XXXX-XXXX" />
            </label>
          )}
          <PasswordField label={mode === 'recover' ? 'Новый пароль' : 'Пароль'} value={password} onChange={setPassword} mode={mode} />
          {mode === 'register' && (
            <label className="ds-label">Имя
              <input className="ds-field" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder="как вас называть" />
            </label>
          )}
          {mode === 'register' && <BirthYearField value={year} set={setYear} />}
          {mode === 'register' && <div style={{ marginTop: 12 }}><ConsentBox value={consents} set={setConsents} /></div>}
        </>)}
        {error && (error === RUDE_NAME ? <NameRefused text={error} login={login} name={name} /> : <div className="wl-err" role="alert">{error}</div>)}
        <div style={{ flex: 1 }} />
        <div className="wl-foot">
          <Button type="submit" wide disabled={busy || !canSubmit}>
            {busy ? 'Минутку…' : mode === 'register' ? (kidYear && !parentStep ? 'Дальше: подтверждение родителя' : 'Создать аккаунт') : mode === 'recover' ? 'Задать пароль' : 'Войти'}
          </Button>
          {mode === 'login' && <Button variant="ghost" wide onClick={() => go('recover')}>Забыли пароль?</Button>}
          {/* войти и создать — друг из друга: гость, открывший «Сохраните прогресс», мог уже иметь аккаунт */}
          {mode === 'register' && !parentStep && <Button variant="ghost" wide data-testid="auth-to-login" onClick={() => { Audio.play('paper'); go('login'); }}>У меня уже есть аккаунт — войти</Button>}
          {mode === 'login' && <Button variant="ghost" wide data-testid="auth-to-register" onClick={() => { Audio.play('paper'); go(onCancel ? 'register' : 'goal'); }}>Нет аккаунта? Создать</Button>}
        </div>
      </form>
    </div>
  );
}
