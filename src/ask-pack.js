/* Покупка «10 вопросов Инфле» (src/learn/rewards.js, ASK_PACK) — одна для лавки (src/learn-shop.jsx) и разговора с Инфлей
   (src/learn-ask.jsx: кончились бесплатные — купить, не выходя из урока). Сначала сервер зачисляет пакет (api/ask.js,
   action: 'buy'), и только потом списываются монеты: нет связи, сервер отказал — монеты остаются у ученика. */
import { ASK_PACK, buy, balance, priceOf, coinsWord } from './learn/rewards.js';
import { dayOf } from './textbook/learn-state.js';
import { loadAccount } from './account.jsx';

export const askPackPrice = (now = Date.now()) => priceOf(ASK_PACK.id, dayOf(now));

// → { ok, text, credits? }
export async function buyAskPack({ learn, update, now = Date.now() }) {
  const account = loadAccount();
  if (!account) return { ok: false, text: 'Купить вопросы можно из аккаунта' };
  const price = askPackPrice(now);
  const have = balance(learn);
  if (have < price) return { ok: false, text: `Не хватает ${price - have} ${coinsWord(price - have)}` };
  let r; let d = {};
  try {
    r = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
      body: JSON.stringify({ token: account.token, action: 'buy', pack: ASK_PACK.size, at: now }) });
    d = await r.json().catch(() => ({}));
  } catch { return { ok: false, text: 'Нет связи — монеты не списаны' }; }
  if (!r.ok) return { ok: false, text: d.error || 'Не получилось — попробуйте ещё раз' };
  const b = buy(learn, ASK_PACK.id, now);
  if (b.ok && !d.again) update(() => b.s, { settle: true });
  return { ok: true, credits: d.credits, text: `+${ASK_PACK.size} вопросов Инфле за ${price} ${coinsWord(price)}. Всего купленных — ${d.credits}.` };
}
