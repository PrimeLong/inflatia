import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { TRACKS } from '../tracks.js';

// пункт владельца 15.11: «давай описание под все остальные треки» — у каждой пьесы саундтрека есть строка для Suno
describe('music/README.md: описание каждой пьесы', () => {
  const md = readFileSync(new URL('../../../music/README.md', import.meta.url), 'utf8');
  // классика — не генерация: её записи описаны в music/CLASSICS.md (источник, исполнитель, лицензия)
  it.each(Object.keys(TRACKS).filter((id) => !TRACKS[id].classic))('%s — строка с файлом, названием и стилем', (id) => {
    const row = md.split('\n').find((l) => l.startsWith(`| \`${id}.mp3\``));
    expect(row, id).toBeTruthy();
    expect(row).toContain(`«${TRACKS[id].name}»`);
    expect(row).toMatch(/`instrumental, [^`]+\d+ bpm[^`]*`/);
    // темп в описании — как у синтезированной пьесы
    expect(row).toContain(`${TRACKS[id].bpm} bpm`);
  });
});

// классика (пункт владельца 29.11, вечер): у каждой записи — источник, исполнитель и лицензия «общественное достояние» или CC0
describe('music/CLASSICS.md: откуда каждая запись классики', () => {
  const md = readFileSync(new URL('../../../music/CLASSICS.md', import.meta.url), 'utf8');
  it.each(Object.keys(TRACKS).filter((id) => TRACKS[id].classic))('%s — строка с источником и лицензией', (id) => {
    const row = md.split('\n').find((l) => l.startsWith(`| \`${id}.mp3\``));
    expect(row, id).toBeTruthy();
    expect(row).toMatch(/https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    expect(row).toMatch(/Public domain|CC0/);
  });
});
