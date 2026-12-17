/* Файлы, которые кладут руками и которые приложение должно узнать при сборке: записанные голоса
   (public/voice/<id>.mp3, src/learn/voice-lines.js), записи книг полки (public/books/<id>.mp3,
   src/learn/book-player.js), портреты «Персоналий» (public/people/<id>.jpg|png|webp с подписями из
   people/credits.csv, src/learn/portraits.js) и записи пьес саундтрека вместо синтеза (public/music/<id>.mp3,
   src/audio/engine.js; music/README.md). Положили файл в папку — после сборки он в деле; руками
   ничего не перечислять. */
import fs from 'node:fs';
import path from 'node:path';

const VOICE_DIR = path.resolve(import.meta.dirname, '../public/voice');
const BOOKS_DIR = path.resolve(import.meta.dirname, '../public/books');
const PEOPLE_DIR = path.resolve(import.meta.dirname, '../public/people');
const CREDITS = path.resolve(import.meta.dirname, '../people/credits.csv');
const MUSIC_DIR = path.resolve(import.meta.dirname, '../public/music');

export function listVoiceFiles(dir = VOICE_DIR) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => /\.mp3$/i.test(f)).map((f) => f.replace(/\.mp3$/i, '')).sort();
}
/* записи книг: книга целиком — 'smith-wealth' (public/books/smith-wealth.mp3), отрывок — 'smith-wealth/pins'
   (public/books/smith-wealth/pins.mp3) */
export function listBookAudio(dir = BOOKS_DIR) {
  if (!fs.existsSync(dir)) return [];
  const whole = listVoiceFiles(dir);
  const parts = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory())
    .flatMap((d) => listVoiceFiles(path.join(dir, d.name)).map((f) => `${d.name}/${f}`));
  return [...whole, ...parts].sort();
}

// портреты: id (имя файла без расширения, маленькими буквами) → имя файла; на один id — первый по алфавиту
export function listPeoplePhotos(dir = PEOPLE_DIR) {
  if (!fs.existsSync(dir)) return {};
  const out = {};
  fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort().forEach((f) => {
    const id = f.replace(/\.[^.]+$/, '').trim().toLowerCase();
    if (id && !out[id]) out[id] = f;
  });
  return out;
}
/* подписи к портретам: строки «id;автор;лицензия;ссылка;заметка», разделитель — точка с запятой; заметка
   (пятый столбец) — для владельца, на экран не идёт; строка заголовка, пустые строки, строки с # и строки
   без автора и лицензии пропускаются */
export function parseCredits(text) {
  const out = {};
  String(text || '').split(/\r?\n/).forEach((line) => {
    const t = line.trim();
    if (!t || t.startsWith('#')) return;
    const [id, author = '', license = '', source = ''] = t.split(';').map((x) => x.trim());
    if (!id || id.toLowerCase() === 'id' || (!author && !license)) return;
    out[id.toLowerCase()] = { author, license, source: /^https:\/\//.test(source) ? source : '' };
  });
  return out;
}
export const readPhotoCredits = (file = CREDITS) => (fs.existsSync(file) ? parseCredits(fs.readFileSync(file, 'utf8')) : {});
/* на сайт идут только фото с подписью — автор, лицензия и https-ссылка (people/README.md, «Подпись»). Фото положили,
   а строку в credits.csv не заполнили — у человека медальон, пока подписи нет: чужое фото без автора и лицензии ученик
   не увидит (так 1.12.2026 было с Кантильоном, Сэем и Найтом — источник не указан). Такие id — в pending. */
const credited = (c) => !!(c && c.author && c.license && c.source);
export function shownPeoplePhotos(dir = PEOPLE_DIR, file = CREDITS) {
  const all = listPeoplePhotos(dir); const credits = readPhotoCredits(file);
  const files = {}; const pending = [];
  Object.entries(all).forEach(([id, f]) => { if (credited(credits[id])) files[id] = f; else pending.push(id); });
  return { files, credits, pending };
}

// записи пьес: id пьесы (имя файла без .mp3, маленькими буквами) — как в src/audio/tracks.js
export const listMusicFiles = (dir = MUSIC_DIR) => [...new Set(listVoiceFiles(dir).map((f) => f.trim().toLowerCase()))].sort();

const LISTS = {
  'virtual:voice-files': { watch: [VOICE_DIR], value: () => listVoiceFiles() },
  'virtual:book-audio': { watch: [BOOKS_DIR], value: () => listBookAudio() },
  'virtual:people-files': { watch: [PEOPLE_DIR, CREDITS], value: () => { const { files, credits } = shownPeoplePhotos(); return { files, credits }; } },
  'virtual:music-files': { watch: [MUSIC_DIR], value: () => listMusicFiles() },
};

export default function voiceFiles() {
  return {
    name: 'voice-files',
    resolveId(id) { return LISTS[id] ? `\0${id}` : null; },
    load(id) {
      const list = id.startsWith('\0') ? LISTS[id.slice(1)] : null;
      if (!list) return null;
      if (!this.meta.watchMode) list.watch.forEach((p) => { if (fs.existsSync(p)) this.addWatchFile(p); });
      return `export default ${JSON.stringify(list.value())};`;
    },
  };
}
