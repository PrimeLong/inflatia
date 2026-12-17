const KEY = 'ems-book-progress';
const listeners = new Set();
function storageKey() {
  try {
    const login = JSON.parse(localStorage.getItem('ems-account') || 'null')?.login;
    return typeof login === 'string' && login ? `${KEY}:${login.toLowerCase()}` : KEY;
  } catch { return KEY; }
}
export const countWords = (text) => text.trim().split(/\s+/u).filter(Boolean).length;

function readAll() {
  try { return JSON.parse(localStorage.getItem(storageKey()) || '{}') || {}; }
  catch { return {}; }
}

export function subscribeBookProgress(listener) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => { listeners.delete(listener); window.removeEventListener('storage', listener); };
}

export function bookProgress(book, all = readAll()) {
  const saved = all[book.id] || {};
  const chapters = {};
  let seen = 0;
  let total = 0;
  let completed = 0;
  for (const chapter of book.passages) {
    let chapterSeen = 0;
    let chapterTotal = 0;
    chapter.text.forEach((paragraph, index) => {
      const words = countWords(paragraph);
      chapterTotal += words;
      if (Number(saved.paragraphs?.[chapter.id]?.[index]) > 0) chapterSeen += words;
    });
    total += chapterTotal;
    seen += chapterSeen;
    chapters[chapter.id] = chapterTotal ? chapterSeen / chapterTotal : 0;
    if (chapters[chapter.id] === 1) completed += 1;
  }
  return { progress: total ? seen / total : 0, chapters, completed, seconds: saved.seconds || 0, position: saved.position, updatedAt: saved.updatedAt || 0 };
}

export function readingPace(all = readAll()) {
  const samples = Object.values(all).flatMap((record) => record.pace || []).filter(Number.isFinite).slice(-20);
  if (samples.length < 3) return 180;
  samples.sort((a, b) => a - b);
  return Math.round((180 + samples[Math.floor(samples.length / 2)] * 2) / 3);
}

export function saveBookPosition(id, position) {
  const all = readAll();
  all[id] = { ...all[id], position, updatedAt: Date.now() };
  try { localStorage.setItem(storageKey(), JSON.stringify(all)); } catch { return; }
  listeners.forEach((listener) => listener());
}

export function saveBookVisit(book, position, seconds, readingMs, pace, leaving = false) {
  const all = readAll();
  const old = all[book.id] || {};
  const chapter = book.passages.find((part) => part.id === position.chapter);
  const paragraph = chapter?.text[position.index];
  if (paragraph == null) return;
  const words = countWords(paragraph);
  const minimum = Math.max(1800, words * 60000 / pace * .56);
  const paragraphs = old.paragraphs || {};
  const done = paragraphs[position.chapter] || {};
  const samples = old.pace || [];
  if (!done[position.index] && readingMs >= minimum) done[position.index] = 1;
  if (leaving && done[position.index] === 1 && words >= 12 && readingMs >= minimum) {
    const sample = words * 60000 / readingMs;
    if (sample >= 75 && sample <= 440) {
      samples.push(sample);
      done[position.index] = 2;
    }
  }
  paragraphs[position.chapter] = done;
  all[book.id] = { paragraphs, position: old.position || position, seconds: (old.seconds || 0) + seconds, updatedAt: Date.now(), pace: samples.slice(-20) };
  try { localStorage.setItem(storageKey(), JSON.stringify(all)); } catch { return; }
  listeners.forEach((listener) => listener());
}
