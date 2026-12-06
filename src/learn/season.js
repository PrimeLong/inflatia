import { dayOf } from '../textbook/learn-state.js';

export const winterSeason = (day = dayOf(Date.now())) => day.startsWith('2026-12-');
