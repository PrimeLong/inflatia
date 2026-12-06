import { loadProgress, saveProgress, mergeResumes } from '../textbook/progress.js';
export const RESUME_MS = 24 * 3600 * 1000;
const KEY = 'ems-learn-resume';

function read() {
  const progress = loadProgress();
  try {
    const old = localStorage.getItem(KEY);
    if (old) {
      const resumes = mergeResumes(progress.resumes, JSON.parse(old));
      saveProgress({ ...progress, resumes });
      localStorage.removeItem(KEY);
      return resumes;
    }
  } catch { /* local storage unavailable */ }
  return progress.resumes || {};
}
function write(id, entry) {
  read(); // переносим старые локальные записи перед первой записью
  const latest = loadProgress();
  saveProgress({ ...latest, resumes: mergeResumes(latest.resumes, { [id]: entry }) });
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('ems-resume-change'));
}
// чистая часть: какие сохранённые уроки ещё можно продолжить, а какие просрочены
export function pruneResumes(map, now = Date.now()) {
  const fresh = {}; const expired = [];
  Object.entries(map || {}).forEach(([id, r]) => {
    if (r?.deleted) return;
    if (r && Number.isFinite(r.at) && now - r.at < RESUME_MS && now >= r.at - 60000) fresh[id] = r;
    else if (r) expired.push({ id, ...r });
  });
  return { fresh, expired };
}

export function saveResume(lessonId, data, now = Date.now()) {
  write(lessonId, { ...data, at: now });
}
export function dropResume(lessonId) {
  const prev = read()[lessonId];
  if (prev && !prev.deleted) write(lessonId, { at: Math.max(Date.now(), prev.at + 1), deleted: true });
}
export function getResume(lessonId, now = Date.now()) {
  return pruneResumes(read(), now).fresh[lessonId] || null;
}
// просроченные уроки забираются из хранилища — вызывающий засчитывает их как брошенные
export function takeExpiredResumes(now = Date.now()) {
  const { expired } = pruneResumes(read(), now);
  expired.forEach(({ id }) => dropResume(id));
  return expired;
}
export const resumeIds = (now = Date.now()) => Object.keys(pruneResumes(read(), now).fresh);

// Раньше в сохранённой практике могли быть задания, которых не было в списке ошибок.
export function getPracticeResume() {
  const resume = getResume('practice');
  const isMistake = (item) => item && !item.weak && !item.pad && item.fresh !== 'sibling';
  return resume?.plan?.items.every(isMistake) && resume.queue.every(isMistake) ? resume : null;
}
