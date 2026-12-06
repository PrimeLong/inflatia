import { useEffect, useState } from 'react';
import { getPlayerId } from '../MacroSimulator.jsx';

// Черновики хранятся на этом устройстве. Выплаты по-прежнему берутся из профиля.
export function useActivityDraft(activity, period, validate) {
  const [key] = useState(() => `ems-activity-draft:${activity}:${getPlayerId()}`);
  const [draft, setDraft] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(key));
      if (stored?.period === period) return validate(stored.draft);
    } catch { /* хранилище недоступно */ }
    return validate(null);
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify({ period, draft })); } catch { /* хранилище недоступно */ }
  }, [key, period, draft]);
  return [draft, setDraft];
}
