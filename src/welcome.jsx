/* ПЕРВЫЙ ЗАПУСК И ВХОД. Приветствие с Инфлей и знаком процента → «Начать» →
   цель и минуты в день → сразу первый урок, без аккаунта (гость, src/lib/guest.js). После
   урока — «Сохраните прогресс» → регистрация: аккаунт забирает прогресс устройства.
   «У меня уже есть аккаунт» → вход (и восстановление по коду, если забыт пароль).
   У каждого экрана один «назад» — стрелка вверху слева. */
import React, { useEffect, useState } from 'react';
import { ArrowLeft, Timer, Coffee, Globe2 } from 'lucide-react';
import { Audio } from './MacroSimulator.jsx';
import { Mascot } from './mascot.jsx';
import { InflatiaMark } from './logo.jsx';
import { DsRoot, Button, IconButton, Heading } from './ds.jsx';
import { useHistoryLayer } from './lib/route.js';
import { PrivacyPage, PRIVACY_TITLE } from './privacy.jsx';
import { TermsPage, TERMS_TITLE } from './terms.jsx';
import './welcome.css';
import { CourseHero } from './kinetic.jsx';
import { ArtStyle } from './ds-art-core.jsx';
import { dsThemeId } from './ds-tokens.js';
import { loadProgress, saveProgress } from './textbook/progress.js';
import { setGoal, setProfile, PROFILE_GOAL_LABEL, LESSONS_FOR_MINUTES } from './textbook/learn-state.js';
import { startGuest } from './lib/guest.js';
import { startWorldTrial, TRIAL_SECONDS } from './lib/world-trial.js';
import { trackOnce } from './lib/client.js';

// ответы первого запуска: после регистрации они уходят в программу ученика (learn.profile)
const ONBOARD_KEY = 'ems-onboarding';
export const loadOnboarding = () => { try { return JSON.parse(localStorage.getItem(ONBOARD_KEY) || 'null'); } catch { return null; } };
const saveOnboarding = (v) => { try { localStorage.setItem(ONBOARD_KEY, JSON.stringify(v)); } catch { /* приватный режим */ } };

// программа ученика: цель, минуты (из них — цель дня и задание дня) и знания (вступительный тест)
function applyPlan(plan) {
  if (!plan || !plan.minutes) return;
  const p = loadProgress();
  saveProgress({ ...p, learn: setGoal(setProfile(p.learn, plan), LESSONS_FOR_MINUTES[plan.minutes] || 1) });
}

export const GOALS = Object.entries(PROFILE_GOAL_LABEL).map(([id, label]) => ({ id, label }));
export const MINUTES = [5, 10, 15, 20];
function Top({ onBack }) {
  return (
    <div className="wl-top">
      {onBack && <IconButton label="Назад" icon={ArrowLeft} data-nav="back" onClick={() => { Audio.play('paper'); onBack(); }} />}
    </div>
  );
}

// три обещания приветствия (мини-урок «за 30 секунд» убран — пункт владельца 08.11, вечер)
export const VALUE_POINTS = [
  ['Пять минут в день', 'Одна идея, один график и вопрос с разбором ответа.', Timer],
  ['Экономика вокруг вас', 'Узнайте, как кофейня у метро решает, сколько брать за чашку.', Coffee],
  ['Знания в деле', 'Управляйте страной в «Мире» и следите за ценами и бюджетом.', Globe2],
];
function Hello({ go }) {
  // документы — с первого экрана: прочитать можно до регистрации (docs/mechanics.md, «Приветствие и загрузка»)
  const [doc, setDoc] = useState(null); // null | 'privacy' | 'terms'
  // воронка начинается с показа приветствия — раз с устройства (docs/mechanics.md, «Аналитика»)
  useEffect(() => { trackOnce('welcome_view'); }, []);
  return (
    <div className="wl wl-hello" data-testid="welcome">

      <div className="wl-body" style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>

        {/* один знак и одно начертание названия с «Миром» (src/logo.jsx) */}
        <header className="wl-header">
          <h1 className="ds-h1 wl-brand" style={{ fontSize: 34, letterSpacing: '.02em', display: 'flex', alignItems: 'center', gap: 10 }} data-testid="brand"><InflatiaMark size={40} title={null} />Инфляция</h1>
          <Button variant="secondary" onClick={() => { Audio.prime(); Audio.play('click'); go('login'); }}>У меня уже есть аккаунт</Button>
        </header>
        <CourseHero welcome>
          <Button onClick={() => { Audio.prime(); Audio.play('click'); trackOnce('welcome_start'); go('goal'); }}>Начать</Button>
        </CourseHero>
        <ul data-testid="welcome-values" className="wl-values">
          {VALUE_POINTS.map(([t, d, Icon], k) => (
            <li key={t} style={{ '--i': k }}><span className="wl-v-ico"><Icon size={19} aria-hidden="true" /></span><span><b>{t}</b> <span className="ds-sub">{d}</span></span></li>
          ))}
        </ul>

      </div>
      <div className="wl-foot">
        <Mascot mood="wave" size={36} />
        {/* «Мир» на пробу — без регистрации и уроков (docs/mechanics.md, «„Мир“ на пробу — без регистрации») */}
        <Button variant="ghost" wide icon={Globe2} data-testid="welcome-world" onClick={() => { Audio.prime(); Audio.play('click'); trackOnce('welcome_world_trial'); startWorldTrial(); }}>Сначала сыграть в «Мир»</Button>
        <div className="ds-faint" style={{ textAlign: 'center', fontSize: 13, marginTop: -6 }} data-testid="welcome-world-note">{Math.round(TRIAL_SECONDS / 60)} минут без регистрации</div>
        <nav className="wl-docs" aria-label="Документы" data-testid="welcome-docs">
          <button type="button" data-testid="welcome-privacy" onClick={() => setDoc('privacy')}>{PRIVACY_TITLE}</button>
          <span aria-hidden="true">·</span>
          <button type="button" data-testid="welcome-terms" onClick={() => setDoc('terms')}>{TERMS_TITLE}</button>
        </nav>
      </div>
      {doc === 'privacy' && <PrivacyPage onClose={() => setDoc(null)} />}
      {doc === 'terms' && <TermsPage onClose={() => setDoc(null)} />}
    </div>
  );
}

function Goal({ go, plan, setPlan }) {
  const ok = plan.goal && plan.minutes;
  const pick = (patch) => { Audio.play('tick'); setPlan((p) => ({ ...p, ...patch })); };
  return (
    <div className="wl" data-testid="welcome-goal">
      <Top onBack={() => go('hello')} />
      <div className="wl-body">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <Mascot mood="hello" size={56} />
          <Heading level={1} look={2} eyebrow="Шаг 1 из 2" title="Зачем вам экономика?" />
        </div>
        <div className="wl-opts" role="group" aria-label="Цель">
          {GOALS.map((g) => <button key={g.id} type="button" className="ds-opt" aria-pressed={plan.goal === g.id} onClick={() => pick({ goal: g.id })}>{g.label}</button>)}
        </div>
        <h2 className="ds-h3" style={{ margin: '22px 0 10px' }}>Сколько минут в день?</h2>
        <div className="wl-opts" role="group" aria-label="Минут в день">
          {MINUTES.map((m) => <button key={m} type="button" className="ds-opt" aria-pressed={plan.minutes === m} onClick={() => pick({ minutes: m })}>{m} минут</button>)}
        </div>
        <h2 className="ds-h3" style={{ margin: '22px 0 10px' }}>Уже знакомы с экономикой?</h2>
        <div className="wl-opts" role="group" aria-label="Знания">
          {[[false, 'Начинаю с нуля'], [true, 'Кое-что знаю']].map(([v, l]) => (
            <button key={l} type="button" className="ds-opt" aria-pressed={plan.knows === v} onClick={() => pick({ knows: v })}>{l}</button>
          ))}
        </div>
      </div>
      <div className="wl-foot">
        <Mascot mood="wave" size={36} />
        <Button wide disabled={!ok} onClick={() => { Audio.play('click'); saveOnboarding(plan); applyPlan(plan); trackOnce('goal_done'); startGuest(); }}>Продолжить</Button>
      </div>
    </div>
  );
}

const AuthForm = React.lazy(() => import('./welcome-auth.jsx'));

export function Welcome({ initialScreen = 'hello', onCancel = null }) {
  const [screen, setScreen] = useState(initialScreen);
  const [plan, setPlan] = useState(() => loadOnboarding() || { goal: null, minutes: null, knows: false });
  const go = (s) => { setScreen(s); window.scrollTo(0, 0); };
  // шаги после приветствия (цель, вход, регистрация) — запись истории: «Назад» браузера возвращает на первый экран
  useHistoryLayer(screen !== initialScreen, () => go(initialScreen));
  return (
    <DsRoot theme={dsThemeId()} page>
      <ArtStyle />

      {screen === 'hello' && <Hello go={go} />}
      {screen === 'goal' && <Goal go={go} plan={plan} setPlan={setPlan} />}
      {(screen === 'register' || screen === 'login' || screen === 'recover') && <React.Suspense fallback={<div className="wl" role="status">Открываем форму…</div>}>
        <AuthForm Top={Top} applyPlan={applyPlan} key={screen} mode={screen} go={go} plan={plan} onCancel={screen === initialScreen ? onCancel : null} />
      </React.Suspense>}
    </DsRoot>
  );
}
export default Welcome;
