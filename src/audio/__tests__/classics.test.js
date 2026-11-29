/* классика (пункт владельца 29.11, вечер): в миксе — только записи, файл которых уже лежит в public/music; у каждой —
   строка в music/CLASSICS.md с источником и лицензией */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { CLASSICS, CLASSICS_READY } from '../classics.js';
import { TRACKS, MOOD_PLAYLISTS } from '../tracks.js';

describe('микс «Классика»', () => {
  it('готовая запись — с файлом; в миксе — только готовые; в «Волне» классики нет', () => {
    CLASSICS_READY.forEach((c) => expect(existsSync(new URL(`../../../public/music/${c.track}.mp3`, import.meta.url)), c.track).toBe(true));
    expect(MOOD_PLAYLISTS.classics || []).toEqual(CLASSICS_READY.map((c) => c.track));
    CLASSICS.filter((c) => !c.ready).forEach((c) => expect(TRACKS[c.track], c.track).toBeUndefined());
    MOOD_PLAYLISTS.wave.forEach((id) => expect(TRACKS[id].classic, id).toBeFalsy());
  });
  it('у каждой готовой записи — источник на Commons и лицензия «общественное достояние» или CC0; у каждой — строка выбора', () => {
    const md = readFileSync(new URL('../../../music/CLASSICS.md', import.meta.url), 'utf8');
    const pick = JSON.parse(readFileSync(new URL('../../../music/classics-pick.json', import.meta.url), 'utf8'));
    expect(pick.map((p) => p.track).sort()).toEqual(CLASSICS.map((c) => c.track).sort());
    CLASSICS_READY.forEach((c) => {
      const row = md.split('\n').find((l) => l.startsWith(`| \`${c.track}.mp3\``));
      expect(row, c.track).toBeTruthy();
      expect(row).toMatch(/https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(row).toMatch(/Public domain|CC0/i);
    });
  });
});
