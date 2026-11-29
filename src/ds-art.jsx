/* ДИЗАЙН-СИСТЕМА ОБУЧЕНИЯ — иллюстрации и живые детали: гильош (узор денежной сетки),
   розетка-водяной знак, оттиск печати, почтовая марка для альбома, гравюры зданий юнитов,
   вырезка из «Вестника» для историй, полоса прогресса урока — линия графика, растущая
   вверх, Инфля, которая надувается с каждым верным ответом подряд, и монеты в конце урока.
   Всё — свой SVG, без библиотек. При «уменьшить движение» всё стоит на месте. */
import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Mascot, OutfitContext, mascotHeight } from './mascot.jsx';

// базовое — хуки, стили, гильош и розетка — в ds-art-core.jsx: его берёт приветствие, не загружая остальное
import { useMedia, useReducedMotion, WIDE_QUERY, useWide, ART_CSS, COIN_CSS, ArtStyle, Guilloche, Rosette } from './ds-art-core.jsx';
export { useMedia, useReducedMotion, WIDE_QUERY, useWide, ART_CSS, ArtStyle, Guilloche, Rosette };

/* Оттиск печати: двойной круг, надпись по кругу, в середине — значок или короткий текст.
   Печати — награды и отметки «пройдено». */
/* Печать: двойное кольцо, надпись по кругу и знак в середине. Надпись растянута ровно на
   окружность (textLength): без обрыва на стыке и без наезда букв; при короткой надписи она
   повторяется через звёздочки. Поворот — внутри рисунка, а не CSS-поворотом всей картинки:
   так края букв и колец сглаживаются, а не идут лесенкой. Знак в середине — тоже SVG. */
const STAMP_R = 36.5;
const STAMP_C = 2 * Math.PI * STAMP_R;
export function Stamp({ text = 'ПРОЙДЕНО', center = null, color = 'var(--ds-bad)', size = 76, rotate = -12, style, testid }) {
  const id = `st${React.useId().replace(/:/g, '')}`;
  /* буквы не мельче 12,5 единиц поля (на печати 64 px — около 8 px): мелкий текст по кругу
     на телефоне рвался. Повторов — сколько влезает целиком; не влезает и один раз — буквы
     сжимаются по ширине, а не шрифт мельчает */
  const unit = `${text} ★ `;
  const fontSize = 12.5; const glyph = fontSize * 0.68;
  const reps = Math.max(1, Math.floor(STAMP_C / (unit.length * glyph)));
  const squeeze = reps * unit.length * glyph > STAMP_C;
  return (
    <span style={{ display: 'inline-block', width: size, height: size, color, ...style }} data-testid={testid}>
      <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={text} shapeRendering="geometricPrecision" textRendering="geometricPrecision">
        <defs><path id={id} d={`M50,50 m-${STAMP_R},0 a${STAMP_R},${STAMP_R} 0 1,1 ${2 * STAMP_R},0 a${STAMP_R},${STAMP_R} 0 1,1 -${2 * STAMP_R},0`} /></defs>
        <g transform={`rotate(${rotate} 50 50)`}>
          <circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" strokeWidth="3" />
          <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="0.8" />
          <circle cx="50" cy="50" r="29.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <text fill="currentColor" fontFamily="var(--ds-head)" fontWeight="700" fontSize={fontSize} dominantBaseline="middle">
            <textPath href={`#${id}`} startOffset="0" textLength={STAMP_C - 0.5} lengthAdjust={squeeze ? 'spacingAndGlyphs' : 'spacing'}>{unit.repeat(reps).trim()} ★</textPath>
          </text>
          {typeof center === 'string' || typeof center === 'number'
            ? <text x="50" y="51" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontFamily="var(--ds-mono)" fontWeight="700" fontSize="15">{center}</text>
            : center && <svg x="38" y="38" width="24" height="24" viewBox="0 0 24 24" overflow="visible" style={{ color: 'currentColor' }}><g transform="translate(2 2)">{center}</g></svg>}
        </g>
      </svg>
    </span>
  );
}
/* Печать-медаль за достижение — сургучная печать без мелкого текста по кругу (он рвался
   на телефоне): got — круг цвета печати с волнистым краем, двойная белая кайма и крупный значок
   белым; не получена — пунктирный контур, бледный значок и замок, чтобы сразу было видно, что
   её ещё нет. Подпись — обычным текстом под печатью. */
const SEAL_EDGE = (() => {
  const pts = [];
  for (let k = 0; k < 96; k += 1) {
    const a = (k / 96) * Math.PI * 2; const r = 45 + 2.2 * Math.cos(a * 16);
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
})();
export function Medal({ icon = null, color = 'var(--u)', size = 72, got = true, label, testid }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={label} data-testid={testid} data-got={String(got)}
      shapeRendering="geometricPrecision" style={{ display: 'block', overflow: 'visible' }}>
      {got ? (
        <>
          <path d={SEAL_EDGE} fill={color} />
          <path d={SEAL_EDGE} fill="#000" opacity=".1" transform="translate(1.5 2)" style={{ mixBlendMode: 'multiply' }} />
          <path d={SEAL_EDGE} fill={color} />
          <circle cx="50" cy="50" r="36" fill="none" stroke="#fff" strokeWidth="2.2" opacity=".85" />
          <circle cx="50" cy="50" r="31.5" fill="none" stroke="#fff" strokeWidth="1" opacity=".6" />
          <ellipse cx="38" cy="30" rx="14" ry="7" fill="#fff" opacity=".16" transform="rotate(-30 38 30)" />
          {icon && <svg x="30" y="30" width="40" height="40" viewBox="0 0 24 24" overflow="visible" style={{ color: '#fff' }}>{icon}</svg>}
        </>
      ) : (
        <>
          <circle cx="50" cy="50" r="44" fill="var(--ds-card2)" stroke="var(--ds-ink3)" strokeWidth="2.4" strokeDasharray="5 5" />
          {icon && <svg x="32" y="32" width="36" height="36" viewBox="0 0 24 24" overflow="visible" style={{ color: 'var(--ds-ink3)', opacity: 0.55 }}>{icon}</svg>}
          <circle cx="78" cy="78" r="13" fill="var(--ds-card)" stroke="var(--ds-ink3)" strokeWidth="2" />
          <g transform="translate(70.5 70) scale(.62)" fill="none" stroke="var(--ds-ink2)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </g>
        </>
      )}
    </svg>
  );
}

// почтовая марка для альбома: перфорация, рамка цвета юнита, номинал и подпись. Ещё не
// заработанная марка — блёклый серый рисунок, но подпись и номер читаются полным контрастом
export function PostStamp({ color, value, caption, children, dim = false, testid }) {
  const ink = dim ? 'var(--ds-ink2)' : 'var(--u-ink)';
  return (
    <span className="ds-postage" style={{ '--u': dim ? 'var(--ds-rule2)' : color }} data-testid={testid} data-dim={dim ? 'true' : undefined}>
      <span className="ds-postage-in" style={{ display: 'block', width: 92 }}>
        {value != null && <span className="ds-num" style={{ position: 'absolute', top: 3, left: 5, fontSize: 12, fontWeight: 700, color: ink }}>{value}</span>}
        <span style={{ display: 'block', minHeight: 62, opacity: dim ? 0.45 : 1, filter: dim ? 'grayscale(1)' : undefined }}>{children}</span>
        <span style={{ display: 'block', font: '700 12px/1.2 var(--ds-head)', letterSpacing: '.04em', textTransform: 'uppercase', color: ink, marginTop: 2 }}>{caption}</span>
      </span>
    </span>
  );
}

/* Гравюры зданий юнитов. alive — юнит пройден: здание в цвете юнита, окна светятся, из
   трубы дым, флаг поднят; иначе — только контур тушью. Поле 120×90, земля на y = 82. */
const B = {
  market: (h) => (
    <>
      {[10, 44, 78].map((x, i) => (
        <g key={x}>
          <rect x={x} y="50" width="32" height="32" fill={h.body} stroke="currentColor" strokeWidth="1.1" />
          <rect x={x + 4} y="60" width="24" height="10" fill={h.hatch} stroke="currentColor" strokeWidth=".6" />
          <path d={`M${x - 3},50 L${x + 35},50 L${x + 31},38 L${x + 1},38 Z`} fill={h.alive ? (i % 2 ? h.wash : h.accent) : 'none'} stroke="currentColor" strokeWidth="1.1" />
          {[0, 1, 2, 3].map((k) => <path key={k} d={`M${x - 3 + k * 9.5},50 q4.75,5 9.5,0`} fill={h.alive ? h.accent : 'none'} stroke="currentColor" strokeWidth=".9" />)}
          <line x1={x + 1} y1="38" x2={x + 1} y2="82" stroke="currentColor" strokeWidth=".8" /><line x1={x + 31} y1="38" x2={x + 31} y2="82" stroke="currentColor" strokeWidth=".8" />
        </g>
      ))}
      <circle cx="20" cy="76" r="3" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".7" /><circle cx="27" cy="77" r="3" fill={h.alive ? h.accent : 'none'} stroke="currentColor" strokeWidth=".7" />
    </>
  ),
  /* ярмарка (монополистическая конкуренция) — не рынок с рядами лавок, а полосатый шатёр с флагом, гирлянды флажков
     на столбах, касса и воздушные шары: раньше у «Ярмарки» была та же гравюра, что у «Рынка» */
  fair: (h) => {
    const pts = [[17, 41.4], [26.6, 41.8], [36.6, 39.4], [47, 34.2]];
    const fills = [h.accent, h.gold, h.wash, h.accent];
    const pennant = ([x, y], k) => <path key={`${x},${y}`} d={`M${x - 3},${y} L${x + 3},${y} L${x},${y + 6} Z`} fill={h.alive ? fills[k % 4] : 'none'} stroke="currentColor" strokeWidth=".6" />;
    return (
      <>
        <line x1="8" y1="34" x2="8" y2="82" stroke="currentColor" strokeWidth="1" /><line x1="112" y1="34" x2="112" y2="82" stroke="currentColor" strokeWidth="1" />
        <path d="M8,38 Q30,50 58,26" fill="none" stroke="currentColor" strokeWidth=".7" /><path d="M112,38 Q90,50 62,26" fill="none" stroke="currentColor" strokeWidth=".7" />
        {pts.map(pennant)}{pts.map(([x, y]) => [120 - x, y]).map(pennant)}
        <rect x="34" y="54" width="52" height="28" fill={h.body} stroke="none" />
        {[0, 1, 2, 3, 4, 5].map((k) => <rect key={k} x={34 + k * (52 / 6)} y="54" width={52 / 6} height="28" fill={k % 2 ? (h.alive ? h.wash : h.hatch) : 'none'} stroke="none" />)}
        <rect x="34" y="54" width="52" height="28" fill="none" stroke="currentColor" strokeWidth="1.1" />
        <path d="M30,54 L60,22 L90,54 Z" fill={h.alive ? h.wash : 'none'} stroke="currentColor" strokeWidth="1.1" />
        {[0, 2, 4].map((k) => <path key={k} d={`M60,22 L${30 + k * 10},54 L${40 + k * 10},54 Z`} fill={h.alive ? h.accent : h.hatch} stroke="currentColor" strokeWidth=".7" />)}
        {[0, 1, 2, 3, 4, 5].map((k) => <path key={k} d={`M${30 + k * 10},54 q5,6 10,0`} fill={h.alive ? (k % 2 ? h.gold : h.accent) : 'none'} stroke="currentColor" strokeWidth=".8" />)}
        <path d="M52,82 L60,63 L68,82 Z" fill={h.hatch} stroke="currentColor" strokeWidth=".9" />
        <line x1="60" y1="22" x2="60" y2="9" stroke="currentColor" strokeWidth="1" />
        <path d="M60,9 L72,12 L60,15 Z" fill={h.alive ? h.flag : 'none'} stroke="currentColor" strokeWidth=".8" />
        <rect x="94" y="64" width="13" height="18" fill={h.body} stroke="currentColor" strokeWidth=".9" />
        <path d="M92,64 L100.5,57 L109,64 Z" fill={h.alive ? h.accent : 'none'} stroke="currentColor" strokeWidth=".9" />
        <rect x="97" y="68" width="7" height="5" fill={h.alive ? h.gold : h.hatch} stroke="currentColor" strokeWidth=".6" />
        <path d="M21,57 L23,76 M27,63 L23,76" stroke="currentColor" strokeWidth=".5" fill="none" />
        <ellipse cx="20" cy="52" rx="4.5" ry="5.5" fill={h.alive ? h.accent : 'none'} stroke="currentColor" strokeWidth=".8" />
        <ellipse cx="27.5" cy="58.5" rx="3.8" ry="4.6" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".8" />
      </>
    );
  },
  workshop: (h) => (
    <>
      <rect x="14" y="44" width="92" height="38" fill={h.body} stroke="currentColor" strokeWidth="1.1" />
      <path d="M14,44 L14,30 L37,44 L37,30 L60,44 L60,30 L83,44 L83,30 L106,44" fill={h.alive ? h.wash : 'none'} stroke="currentColor" strokeWidth="1.1" />
      {[20, 43, 66, 89].map((x) => <rect key={x} x={x} y="52" width="12" height="12" fill={h.alive ? h.gold : h.hatch} stroke="currentColor" strokeWidth=".8" />)}
      <rect x="50" y="66" width="20" height="16" fill={h.hatch} stroke="currentColor" strokeWidth=".9" />
      <rect x="92" y="14" width="8" height="22" fill={h.body} stroke="currentColor" strokeWidth="1" />
      {h.smoke(96, 10)}
    </>
  ),
  bakery: (h) => (
    <>
      <rect x="22" y="46" width="70" height="36" fill={h.body} stroke="currentColor" strokeWidth="1.1" />
      <path d="M16,48 L57,20 L98,48 Z" fill={h.alive ? h.wash : h.hatch} stroke="currentColor" strokeWidth="1.1" />
      <rect x="72" y="22" width="8" height="16" fill={h.body} stroke="currentColor" strokeWidth="1" />
      <rect x="30" y="56" width="22" height="16" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".9" /><line x1="30" y1="64" x2="52" y2="64" stroke="currentColor" strokeWidth=".6" />
      <rect x="62" y="58" width="14" height="24" fill={h.hatch} stroke="currentColor" strokeWidth=".9" />
      <line x1="92" y1="52" x2="104" y2="52" stroke="currentColor" strokeWidth="1" />
      <path d="M104,52 c-6,0 -6,10 0,10 c6,0 6,-10 0,-10 m-3,3 c2,3 4,3 6,0" fill={h.alive ? h.accent : 'none'} stroke="currentColor" strokeWidth="1" />
      {h.smoke(76, 18)}
    </>
  ),
  bank: (h) => (
    <>
      <path d="M12,82 L108,82 L104,76 L16,76 Z" fill={h.hatch} stroke="currentColor" strokeWidth="1" />
      <path d="M16,76 L104,76 L104,72 L16,72 Z" fill={h.body} stroke="currentColor" strokeWidth=".9" />
      {[24, 42, 60, 78, 96].map((x) => <g key={x}><rect x={x - 4} y="42" width="8" height="30" fill={h.alive ? h.wash : h.body} stroke="currentColor" strokeWidth=".9" /><line x1={x} y1="44" x2={x} y2="70" stroke="currentColor" strokeWidth=".4" /></g>)}
      <rect x="14" y="36" width="92" height="6" fill={h.body} stroke="currentColor" strokeWidth="1" />
      <path d="M12,36 L60,14 L108,36 Z" fill={h.alive ? h.accent : h.hatch} stroke="currentColor" strokeWidth="1.1" />
      <circle cx="60" cy="28" r="4" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".9" />
    </>
  ),
  exchange: (h) => (
    <>
      <rect x="10" y="52" width="100" height="30" fill={h.body} stroke="currentColor" strokeWidth="1.1" />
      {[34, 48, 62, 76].map((x) => <rect key={x} x={x - 3} y="54" width="6" height="28" fill={h.alive ? h.wash : h.body} stroke="currentColor" strokeWidth=".8" />)}
      {[16, 94].map((x) => <rect key={x} x={x} y="60" width="10" height="12" fill={h.alive ? h.gold : h.hatch} stroke="currentColor" strokeWidth=".8" />)}
      <rect x="28" y="46" width="64" height="6" fill={h.body} stroke="currentColor" strokeWidth="1" />
      <path d="M36,46 C36,24 84,24 84,46 Z" fill={h.alive ? h.accent : h.hatch} stroke="currentColor" strokeWidth="1.1" />
      <line x1="60" y1="28" x2="60" y2="16" stroke="currentColor" strokeWidth="1" />
      <path d="M60,16 L72,19 L60,22 Z" fill={h.alive ? h.flag : 'none'} stroke="currentColor" strokeWidth=".8" />
    </>
  ),
  ministry: (h) => (
    <>
      <rect x="8" y="40" width="104" height="42" fill={h.body} stroke="currentColor" strokeWidth="1.1" />
      {[14, 26, 38, 74, 86, 98].map((x) => [46, 60].map((y) => <rect key={`${x}${y}`} x={x} y={y} width="7" height="9" fill={h.alive ? h.gold : h.hatch} stroke="currentColor" strokeWidth=".6" />))}
      <rect x="48" y="34" width="24" height="48" fill={h.alive ? h.wash : h.body} stroke="currentColor" strokeWidth="1" />
      <path d="M46,34 L60,24 L74,34 Z" fill={h.alive ? h.accent : h.hatch} stroke="currentColor" strokeWidth="1" />
      <rect x="55" y="64" width="10" height="18" fill={h.hatch} stroke="currentColor" strokeWidth=".8" />
      <line x1="60" y1="24" x2="60" y2="8" stroke="currentColor" strokeWidth="1" />
      <path d="M60,8 L74,11 L60,15 Z" fill={h.alive ? h.flag : 'none'} stroke="currentColor" strokeWidth=".8" />
    </>
  ),
  /* порт: склад стоит на причале (земля — y = 82, как у всех зданий), у стенки причала — кран, стрела над водой и груз на
     тросе; справа — корабль, корпус по ватерлинию в воде, волны — под линией воды. Прежняя гравюра была сломанной: склад
     висел над землёй, волны шли поперёк земли и под складом, кран был двумя палками с лишними штрихами */
  port: (h) => (
    <>
      <rect x="6" y="54" width="42" height="28" fill={h.body} stroke="currentColor" strokeWidth="1.1" />
      <path d="M3,54 L27,41 L51,54 Z" fill={h.alive ? h.wash : h.hatch} stroke="currentColor" strokeWidth="1" />
      <rect x="19" y="64" width="16" height="18" fill={h.hatch} stroke="currentColor" strokeWidth=".8" />
      <line x1="27" y1="64" x2="27" y2="82" stroke="currentColor" strokeWidth=".6" />
      {[10, 39].map((x) => <rect key={x} x={x} y="60" width="5" height="6" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".6" />)}
      {[[52, 76], [52, 70], [57, 76]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="6" height="6" fill={h.alive ? h.accent : 'none'} stroke="currentColor" strokeWidth=".6" />)}
      <line x1="62" y1="82" x2="62" y2="24" stroke="currentColor" strokeWidth="1.1" /><line x1="68" y1="82" x2="68" y2="28" stroke="currentColor" strokeWidth="1.1" />
      {[34, 46, 58, 70].map((y) => <path key={y} d={`M62,${y} L68,${y + 12} M68,${y} L62,${y + 12}`} stroke="currentColor" strokeWidth=".5" fill="none" />)}
      <path d="M62,24 L112,30 L68,32 Z" fill="none" stroke="currentColor" strokeWidth="1" />
      <line x1="98" y1="29" x2="98" y2="40" stroke="currentColor" strokeWidth=".7" />
      <rect x="93" y="40" width="10" height="8" fill={h.alive ? h.accent : 'none'} stroke="currentColor" strokeWidth=".8" />
      <path d="M72,74 L116,74 L110,86 L78,86 Z" fill={h.body} stroke="currentColor" strokeWidth="1.1" />
      <rect x="86" y="64" width="16" height="10" fill={h.alive ? h.wash : h.hatch} stroke="currentColor" strokeWidth=".9" />
      {[89, 95].map((x) => <rect key={x} x={x} y="67" width="3.5" height="3.5" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".5" />)}
      <rect x="76" y="62" width="5" height="12" fill={h.alive ? h.accent : 'none'} stroke="currentColor" strokeWidth=".8" />
      {h.smoke(78.5, 57)}
      <path d="M70,89 q4,-2.4 8,0 t8,0 t8,0 t8,0 t8,0 t8,0" fill="none" stroke="currentColor" strokeWidth=".6" opacity=".7" />
    </>
  ),
  /* сберкасса (юнит «Доходы, расходы и сбережения»): здание с колоннами на ступенях, на фронтоне — копилка с монетой над
     прорезью. Прежняя гравюра была странной (пункт владельца 18.11): копилка налезала на нижнее окно, монета — на углы двух окон */
  savings: (h) => (
    <>
      <path d="M12,82 L108,82 L104,77 L16,77 Z" fill={h.alive ? h.wash : 'none'} stroke="currentColor" strokeWidth=".9" />
      <path d="M18,77 L102,77 L99,73 L21,73 Z" fill={h.alive ? h.wash : 'none'} stroke="currentColor" strokeWidth=".8" />
      <rect x="24" y="44" width="72" height="29" fill={h.body} stroke="currentColor" strokeWidth="1.1" />
      <rect x="20" y="39" width="80" height="5" fill={h.alive ? h.wash : h.hatch} stroke="currentColor" strokeWidth=".9" />
      <path d="M17,39 L60,17 L103,39 Z" fill={h.alive ? h.wash : h.hatch} stroke="currentColor" strokeWidth="1.1" />
      <g data-part="piggy">
        <ellipse cx="60" cy="31" rx="8" ry="5.2" fill={h.alive ? h.accent : 'none'} stroke="currentColor" strokeWidth=".9" />
        <path d="M54.5,27.6 L55.5,24.6 L57.8,26.9" fill={h.alive ? h.accent : 'none'} stroke="currentColor" strokeWidth=".7" />
        <path d="M67.6,30 l2.4,-0.8 l0,2.6 Z" fill={h.alive ? h.accent : 'none'} stroke="currentColor" strokeWidth=".6" />
        <path d="M56,35.6 v1.8 M64,35.6 v1.8" stroke="currentColor" strokeWidth=".9" />
        <rect x="58" y="26.2" width="4" height="1.2" fill="currentColor" />
        <circle cx="60" cy="22.6" r="2.2" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".7" />
      </g>
      {[28, 42, 72, 86].map((x) => (
        <g key={x} data-part="column">
          <rect x={x} y="44.5" width="6" height="28.5" fill={h.alive ? h.wash : 'none'} stroke="currentColor" strokeWidth=".7" />
          <rect x={x - 1} y="44.5" width="8" height="2" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".5" />
          <line x1={x + 3} y1="47" x2={x + 3} y2="72" stroke="currentColor" strokeWidth=".35" opacity=".6" />
        </g>
      ))}
      <path d="M52,73 L52,59 A8,8 0 0 1 68,59 L68,73 Z" fill={h.hatch} stroke="currentColor" strokeWidth=".9" />
      <line x1="60" y1="53" x2="60" y2="73" stroke="currentColor" strokeWidth=".5" />
      <circle cx="57.5" cy="64" r=".8" fill="currentColor" /><circle cx="62.5" cy="64" r=".8" fill="currentColor" />
    </>
  ),
  /* базар — торговые ряды (юнит «Цены и покупки»): длинный корпус с пятью арками-лавками, полосатые навесы над прилавками,
     на фронтоне — весы с ценником; на прилавках — ящики с товаром */
  arcade: (h) => (
    <>
      <path d="M10,82 L110,82 L107,78 L13,78 Z" fill={h.alive ? h.wash : 'none'} stroke="currentColor" strokeWidth=".9" />
      <rect x="14" y="44" width="92" height="34" fill={h.body} stroke="currentColor" strokeWidth="1.1" />
      <rect x="11" y="39" width="98" height="5" fill={h.alive ? h.wash : h.hatch} stroke="currentColor" strokeWidth=".9" />
      <path d="M38,39 L60,22 L82,39 Z" fill={h.alive ? h.wash : h.hatch} stroke="currentColor" strokeWidth="1.1" />
      <g data-part="scales">
        <line x1="60" y1="26.5" x2="60" y2="35.5" stroke="currentColor" strokeWidth=".8" />
        <line x1="53" y1="28.6" x2="67" y2="28.6" stroke="currentColor" strokeWidth=".8" />
        <path d="M50.6,32.4 Q53,34.8 55.4,32.4 Z M64.6,32.4 Q67,34.8 69.4,32.4 Z" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".6" />
        <path d="M53,28.6 L51,32.4 M53,28.6 L55,32.4 M67,28.6 L65,32.4 M67,28.6 L69,32.4" stroke="currentColor" strokeWidth=".45" />
        <circle cx="60" cy="25.6" r="1.4" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".6" />
      </g>
      {[17, 35, 53, 71, 89].map((x, i) => (
        <g key={x} data-part="stall">
          <path d={`M${x + 1},78 L${x + 1},60 A6.5,6.5 0 0 1 ${x + 14},60 L${x + 14},78`} fill={h.hatch} stroke="currentColor" strokeWidth=".8" />
          <path d={`M${x - 1},50 L${x + 16},50 L${x + 17.5},55.5 L${x - 2.5},55.5 Z`} fill={h.alive ? (i % 2 ? h.gold : h.accent) : 'none'} stroke="currentColor" strokeWidth=".7" />
          <path d={`M${x + 3.2},50 L${x + 2.6},55.5 M${x + 7.5},50 L${x + 7.5},55.5 M${x + 11.8},50 L${x + 12.4},55.5`} stroke="currentColor" strokeWidth=".4" opacity=".7" />
          <rect x={x + 2.5} y="71" width="10" height="4" fill={h.alive ? h.wash : 'none'} stroke="currentColor" strokeWidth=".55" />
          <circle cx={x + 5} cy="70.2" r="1.2" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".4" />
          <circle cx={x + 8.6} cy="70" r="1.3" fill={h.alive ? h.accent : 'none'} stroke="currentColor" strokeWidth=".4" />
        </g>
      ))}
    </>
  ),
  /* ларёк (юнит «Своё дело»): велоремонт Тимура — будка с полосатым навесом, вывеска с ключом и шестерёнкой, окно-прилавок
     с кассой и монетами, у будки — велосипед на подножке, слева — доска с ценами починки */
  kiosk: (h) => (
    <>
      <path d="M8,82 L112,82 L109,78 L11,78 Z" fill={h.alive ? h.wash : 'none'} stroke="currentColor" strokeWidth=".9" />
      <rect x="30" y="40" width="50" height="38" fill={h.body} stroke="currentColor" strokeWidth="1.1" />
      <path d="M27,40 L83,40 L79,33 L31,33 Z" fill={h.alive ? h.wash : h.hatch} stroke="currentColor" strokeWidth="1" />
      <g data-part="sign">
        <rect x="37" y="19" width="36" height="12" rx="1.5" fill={h.alive ? h.wash : 'none'} stroke="currentColor" strokeWidth=".9" />
        <line x1="42" y1="31" x2="42" y2="33" stroke="currentColor" strokeWidth=".8" /><line x1="68" y1="31" x2="68" y2="33" stroke="currentColor" strokeWidth=".8" />
        <path d="M43.5,28.4 L50.6,21.8 M49.2,20.6 A2.4,2.4 0 1 0 51.8,23.2" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
        <circle cx="62" cy="25" r="3.3" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".8" />
        <circle cx="62" cy="25" r="1.1" fill="currentColor" />
        {[0, 60, 120, 180, 240, 300].map((a) => <line key={a} x1={62 + 3.3 * Math.cos((a * Math.PI) / 180)} y1={25 + 3.3 * Math.sin((a * Math.PI) / 180)} x2={62 + 4.6 * Math.cos((a * Math.PI) / 180)} y2={25 + 4.6 * Math.sin((a * Math.PI) / 180)} stroke="currentColor" strokeWidth="1.1" />)}
        <line x1="73" y1="21" x2="73" y2="13" stroke="currentColor" strokeWidth=".8" />
        <path d="M73,13 L80,15 L73,17 Z" fill={h.alive ? h.flag : 'none'} stroke="currentColor" strokeWidth=".6" />
      </g>
      <path d="M26,40 L84,40 L86.5,47 L23.5,47 Z" fill={h.alive ? h.accent : 'none'} stroke="currentColor" strokeWidth=".9" />
      {[0, 1, 2, 3, 4, 5, 6].map((k) => <path key={k} d={`M${23.5 + k * 9},47 L${26 + k * 8.3},40 L${30.2 + k * 8.3},40 L${28 + k * 9},47 Z`} fill={h.alive ? h.gold : h.hatch} stroke="none" opacity={k % 2 ? 0 : 1} />)}
      {[0, 1, 2, 3, 4, 5, 6].map((k) => <path key={k} d={`M${23.5 + k * 9},47 q4.5,4 9,0`} fill={h.alive ? (k % 2 ? h.gold : h.accent) : 'none'} stroke="currentColor" strokeWidth=".7" />)}
      <rect x="36" y="52" width="38" height="13" fill={h.hatch} stroke="currentColor" strokeWidth=".8" />
      <rect x="33" y="65" width="44" height="3" fill={h.alive ? h.wash : 'none'} stroke="currentColor" strokeWidth=".8" />
      <rect x="39" y="60" width="9" height="5" fill={h.alive ? h.wash : 'none'} stroke="currentColor" strokeWidth=".6" />
      <circle cx="53" cy="63.6" r="1.4" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".5" /><circle cx="56.4" cy="63.8" r="1.3" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".5" />
      <path d="M62,64.6 L70,59.4 M69.2,58 A1.6,1.6 0 1 0 71,60.2" fill="none" stroke="currentColor" strokeWidth=".8" strokeLinecap="round" />
      <g data-part="bike">
        {[91, 107].map((x) => <g key={x}><circle cx={x} cy="74.5" r="6.8" fill="none" stroke="currentColor" strokeWidth="1" /><circle cx={x} cy="74.5" r="1" fill="currentColor" />
          <path d={`M${x - 6.8},74.5 L${x + 6.8},74.5 M${x},67.7 L${x},81.3`} stroke="currentColor" strokeWidth=".35" opacity=".6" /></g>)}
        <path d="M91,74.5 L97.5,66 L104.5,66 L107,74.5 M97.5,66 L99,74.5 L91,74.5 M99,74.5 L104.5,66" fill="none" stroke={h.alive ? h.accent : 'currentColor'} strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M96.5,63.6 L99,63.6 M97.5,66 L97.6,63.6 M104.5,66 L103.4,61.6 L106.4,61" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
      </g>
      <g data-part="board">
        <path d="M11,82 L15,59 M25,82 L21,59" stroke="currentColor" strokeWidth=".8" />
        <rect x="12" y="58" width="12" height="15" fill={h.alive ? h.wash : 'none'} stroke="currentColor" strokeWidth=".8" />
        <path d="M14,62 L22,62 M14,65.5 L22,65.5 M14,69 L20,69" stroke="currentColor" strokeWidth=".5" />
      </g>
    </>
  ),
  store: (h) => (
    <>
      <rect x="18" y="30" width="84" height="52" fill={h.body} stroke="currentColor" strokeWidth="1.1" />
      <rect x="24" y="36" width="72" height="10" fill={h.alive ? h.accent : h.hatch} stroke="currentColor" strokeWidth=".9" />
      {[26, 44, 62, 80].map((x) => <rect key={x} x={x} y="50" width="14" height="10" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".7" />)}
      <path d="M14,64 L106,64 L100,70 L20,70 Z" fill={h.alive ? h.wash : 'none'} stroke="currentColor" strokeWidth="1" />
      <rect x="26" y="70" width="30" height="12" fill={h.hatch} stroke="currentColor" strokeWidth=".8" /><rect x="64" y="70" width="14" height="12" fill={h.hatch} stroke="currentColor" strokeWidth=".8" />
    </>
  ),
  // кофейня: домик со скатной крышей, вывеска-чашка с паром, маркиз над окном, столик с зонтом
  cafe: (h) => (
    <>
      <rect x="14" y="44" width="64" height="38" fill={h.body} stroke="currentColor" strokeWidth="1.1" />
      <path d="M10,46 L46,24 L82,46 Z" fill={h.alive ? h.wash : h.hatch} stroke="currentColor" strokeWidth="1.1" />
      <circle cx="46" cy="37" r="6.5" fill={h.alive ? h.accent : 'none'} stroke="currentColor" strokeWidth=".9" />
      <path d="M42.5,35 h7 v3.2 a3.5,3.5 0 0 1 -7,0 Z M49.5,36 a1.6,1.6 0 0 1 0,3" fill={h.alive ? '#fff' : 'none'} stroke={h.alive ? '#fff' : 'currentColor'} strokeWidth=".8" />
      {[0, 1, 2, 3].map((k) => <path key={k} d={`M${20 + k * 8},52 h8 v3 a4,4 0 0 1 -8,0 Z`} fill={h.alive ? (k % 2 ? h.wash : h.accent) : (k % 2 ? 'none' : h.hatch)} stroke="currentColor" strokeWidth=".7" />)}
      <rect x="20" y="60" width="32" height="14" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".9" /><line x1="36" y1="60" x2="36" y2="74" stroke="currentColor" strokeWidth=".6" />
      <rect x="58" y="58" width="13" height="24" fill={h.hatch} stroke="currentColor" strokeWidth=".9" />
      <path d="M88,48 Q99,38 110,48 Z" fill={h.alive ? h.accent : h.hatch} stroke="currentColor" strokeWidth=".9" />
      <line x1="99" y1="48" x2="99" y2="74" stroke="currentColor" strokeWidth="1" />
      <ellipse cx="99" cy="74" rx="10" ry="2.4" fill={h.body} stroke="currentColor" strokeWidth=".9" />
      <line x1="99" y1="76" x2="99" y2="82" stroke="currentColor" strokeWidth="1" />
      {[86, 112].map((x) => <path key={x} d={`M${x},82 v-8 h${x < 99 ? 5 : -5}`} fill="none" stroke="currentColor" strokeWidth=".9" />)}
      {h.alive && [0, 1].map((k) => <path key={k} d={`M${44 + k * 4},29 q-2,-3 0,-6`} fill="none" stroke="currentColor" strokeWidth=".6" opacity=".6" />)}
    </>
  ),
  // гастроном: вывеска на крыше, полосатый маркиз с фестонами, витрины с товаром, ценник у входа
  grocery: (h) => (
    <>
      <rect x="12" y="40" width="96" height="42" fill={h.body} stroke="currentColor" strokeWidth="1.1" />
      <rect x="8" y="34" width="104" height="6" fill={h.alive ? h.wash : h.hatch} stroke="currentColor" strokeWidth="1" />
      <line x1="38" y1="34" x2="38" y2="28" stroke="currentColor" strokeWidth="1" /><line x1="82" y1="34" x2="82" y2="28" stroke="currentColor" strokeWidth="1" />
      <rect x="26" y="16" width="68" height="13" rx="2" fill={h.alive ? h.accent : h.hatch} stroke="currentColor" strokeWidth="1" />
      <text x="60" y="25.5" textAnchor="middle" fontSize="7.2" fontWeight="700" letterSpacing=".6" fill={h.alive ? '#fff' : 'currentColor'} style={{ fontFamily: 'var(--ds-sans, sans-serif)' }}>ГАСТРОНОМ</text>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => (
        <path key={k} d={`M${16 + k * 11},44 h11 v4 a5.5,5.5 0 0 1 -11,0 Z`} fill={h.alive ? (k % 2 ? h.wash : h.accent) : (k % 2 ? 'none' : h.hatch)} stroke="currentColor" strokeWidth=".7" />
      ))}
      {[[18, 52], [68, 102]].map(([x0, x1]) => <rect key={x0} x={x0} y="56" width={x1 - x0} height="20" fill="none" stroke="currentColor" strokeWidth=".9" />)}
      <g stroke="currentColor" strokeWidth=".7">
        <path d="M22,75 v-8 q0,-2 1.5,-3 v-3 h2 v3 q1.5,1 1.5,3 v8 Z" fill={h.alive ? h.wash : 'none'} />
        <path d="M30,75 v-8 q0,-2 1.5,-3 v-3 h2 v3 q1.5,1 1.5,3 v8 Z" fill={h.alive ? h.accent : 'none'} />
        <ellipse cx="43" cy="72" rx="6" ry="3" fill={h.alive ? h.gold : 'none'} /><path d="M39,71 l2,-1.5 M43,70.5 l2,-1.5" fill="none" />
        <rect x="72" y="66" width="8" height="9" rx="1.5" fill={h.alive ? h.wash : 'none'} /><rect x="71.5" y="64" width="9" height="2.5" fill={h.body} />
        {[[86, 72], [91, 72], [88.5, 67.5]].map(([cx, cy]) => <circle key={`${cx}${cy}`} cx={cx} cy={cy} r="2.6" fill={h.alive ? h.accent : 'none'} />)}
        <rect x="95" y="64" width="5" height="11" fill={h.alive ? h.gold : 'none'} />
      </g>
      <rect x="54" y="58" width="12" height="24" fill={h.hatch} stroke="currentColor" strokeWidth=".9" />
      <line x1="60" y1="58" x2="60" y2="82" stroke="currentColor" strokeWidth=".5" />
      <line x1="104" y1="40" x2="104" y2="50" stroke="currentColor" strokeWidth=".6" />
      <path d="M100,50 h8 v7 l-4,3 l-4,-3 Z" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth=".8" /><circle cx="104" cy="52.5" r=".9" fill="currentColor" />
    </>
  ),
  factory: (h) => (
    <>
      <rect x="10" y="50" width="100" height="32" fill={h.body} stroke="currentColor" strokeWidth="1.1" />
      <path d="M10,50 L30,40 L30,50 L50,40 L50,50 L70,40 L70,50" fill={h.alive ? h.wash : 'none'} stroke="currentColor" strokeWidth="1" />
      {[82, 96].map((x) => <rect key={x} x={x} y="18" width="8" height="32" fill={h.body} stroke="currentColor" strokeWidth="1" />)}
      {[16, 32, 48, 64].map((x) => <rect key={x} x={x} y="58" width="10" height="10" fill={h.alive ? h.gold : h.hatch} stroke="currentColor" strokeWidth=".7" />)}
      {h.smoke(86, 14)}{h.smoke(100, 14, 1.2)}
    </>
  ),
  tower: (h) => (
    <>
      <rect x="18" y="54" width="84" height="28" fill={h.body} stroke="currentColor" strokeWidth="1.1" />
      <rect x="46" y="22" width="28" height="60" fill={h.alive ? h.wash : h.body} stroke="currentColor" strokeWidth="1.1" />
      <path d="M44,22 L60,6 L76,22 Z" fill={h.alive ? h.accent : h.hatch} stroke="currentColor" strokeWidth="1" />
      <circle cx="60" cy="34" r="8" fill={h.alive ? h.gold : 'none'} stroke="currentColor" strokeWidth="1" /><path d="M60,34 L60,29 M60,34 L64,36" stroke="currentColor" strokeWidth="1" />
      {[24, 36, 82, 94].map((x) => <rect key={x} x={x - 3} y="60" width="7" height="9" fill={h.hatch} stroke="currentColor" strokeWidth=".6" />)}
    </>
  ),
};
function useEngraving(kind, alive, color) {
  const reduced = useReducedMotion();
  const id = `hatch${React.useId().replace(/:/g, '')}`;
  const draw = B[kind] || B.store;
  const h = {
    alive, accent: color, gold: 'var(--ds-gold-soft)', flag: color,
    wash: `color-mix(in srgb, ${color} 22%, var(--ds-card))`, body: alive ? `color-mix(in srgb, ${color} 10%, var(--ds-card))` : 'var(--ds-card)', hatch: `url(#${id})`,
    smoke: (x, y, delay = 0) => (alive && !reduced ? (
      <g>{[0, 0.9, 1.8].map((d) => <circle key={d} className="ds-smoke" cx={x} cy={y} r="3.2" fill="var(--ds-ink3)" style={{ animationDelay: `${d + delay}s` }} />)}</g>
    ) : null),
  };
  const inner = (
    <>
      <defs>
        <pattern id={id} width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="3.2" stroke="currentColor" strokeWidth=".6" /></pattern>
      </defs>
      <path d="M2,82 L118,82" stroke="currentColor" strokeWidth="1.2" />
      {[6, 18, 30, 88, 100, 112].map((x) => <line key={x} x1={x} y1="84" x2={x + 5} y2="87" stroke="currentColor" strokeWidth=".6" opacity=".7" />)}
      {draw(h)}
    </>
  );
  return { inner, ink: alive ? 'var(--ds-ink)' : 'var(--ds-ink3)' };
}
export function Engraving({ kind = 'store', alive = false, size = 120, color = 'var(--u)', label }) {
  const { inner, ink } = useEngraving(kind, alive, color);
  return (
    <svg viewBox="0 0 120 90" width={size} height={(size * 90) / 120} role="img" aria-label={label || 'здание'} data-testid="engraving" data-kind={kind} data-alive={String(alive)}
      style={{ color: ink, display: 'block', flexShrink: 0 }}>{inner}</svg>
  );
}
// та же гравюра внутри другого рисунка (карта Инфляции): x, y — левый верхний угол, scale — масштаб
export function EngravingG({ kind = 'store', alive = false, x = 0, y = 0, scale = 1, color = 'var(--u)' }) {
  const { inner, ink } = useEngraving(kind, alive, color);
  return <g transform={`translate(${x},${y}) scale(${scale})`} style={{ color: ink }} data-kind={kind} data-alive={String(alive)}>{inner}</g>;
}

// вырезка из «Вестника» — рамка истории: шапка газеты, номер и рубрика, текст
export function Clipping({ issue, rubric, children, testid }) {
  return (
    <div style={{ filter: 'drop-shadow(0 2px 3px var(--ds-shade))', transform: 'rotate(-.6deg)' }} data-testid={testid}>
      <div className="ds-clip">
        <div className="ds-clip-mast">Вестник Инфляции</div>
        <div className="ds-clip-meta"><span>{issue}</span><span>{rubric}</span></div>
        {children}
      </div>
    </div>
  );
}

/* Полоса уровня — сколько упражнений урока пройдено: отрезок на каждое упражнение, верный
   ответ — в цвете юнита, ошибка — красной штриховкой, текущее — рамкой. pulse растёт с каждым
   верным ответом серии: последний отрезок коротко вспыхивает (около 0,5 с). Справа — счёт. */
/* onBack — «назад на одну карточку»: отрезок перед текущим (если ответов ещё нет — сам текущий)
   становится кнопкой со стрелкой «‹»; касание открывает предыдущую карточку. */
/* сколько отрезков влезает в полосу шириной w: не уже SEG_MIN; не влезают все — показываем «окно»
   вокруг текущего (два будущих впереди), прошлые уходят за левый край с затуханием. Раньше в уроке
   на 15–20 заданий отрезки на телефоне сжимались до 5 px (жалоба) */
export const SEG_MIN = 9;
export function segWindow(n, done, w, gap = 3) {
  const cap = Math.max(4, Math.floor((w + gap) / (SEG_MIN + gap)));
  if (!w || n <= cap) return { from: 0, to: n, cut: false };
  const from = Math.max(0, Math.min(n - cap, done + 3 - cap));
  return { from, to: from + cap, cut: from > 0 };
}
export function ProgressChart({ answers = [], total, pulse = 0, testid = 'lesson-progress', onBack = null, onForward = null }) {
  const n = Math.max(1, total);
  const done = Math.min(answers.length, n);
  const pct = Math.round((done / n) * 100);
  const backAt = onBack ? Math.max(0, done - 1) : -1;
  const track = useRef(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = track.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const win = segWindow(n, done, w);
  return (
    <div className="ds-level" data-testid={testid} data-glow={pulse ? 'pulse' : 'off'}>
      <div className={`ds-level-track${win.cut ? ' cut' : ''}`} ref={track} data-from={win.from}>
        {Array.from({ length: n }, (_, i) => {
          if (i < win.from || i >= win.to) return null;
          const st = i < done ? (answers[i] ? 'ok' : 'bad') : i === done ? 'cur' : '';
          const cls = `${st} ${i === done - 1 && answers[i] && pulse ? 'ds-pulse' : ''}`;
          if (i === backAt) {
            return <button key={`b${i === done - 1 ? pulse : i}`} type="button" className={`${cls} ds-level-back`} data-testid="lesson-back"
              aria-label="Назад: предыдущая карточка" title="Предыдущая карточка" onClick={onBack} />;
          }
          // смотрим прошлую карточку — текущий отрезок ведёт обратно, тоже сверху (жалоба mw0f1tkr)
          if (onForward && i === done) {
            return <button key="fwd" type="button" className={`${cls} ds-level-back ds-level-fwd`} data-testid="lesson-forward"
              aria-label="Вперёд: к текущей карточке" title="К текущей карточке" onClick={onForward} />;
          }
          return <i key={i === done - 1 ? `p${pulse}` : i} className={cls} />;
        })}
      </div>
      {/* прогресс для экранного диктора — на счёте: в полосе есть кнопка «назад», а у progressbar детей-кнопок быть не должно */}
      <span className="ds-num ds-level-n" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Пройдено ${done} из ${n}`}>{done}/{n}</span>
    </div>
  );
}

/* Инфля надувается с каждым верным ответом подряд (до пяти) и мягко сдувается после ошибки.
   Место под самую большую Инфлю (и под её шляпу) оставлено заранее — она не уходит за край. */
const INFLA_MAX = 1.3;
export function InflaMeter({ streak = 0, mood = 'hello', size = 40 }) {
  const k = 1 + 0.06 * Math.min(streak, 5);
  const prev = useRef(k);
  const deflate = k < prev.current;
  useEffect(() => { prev.current = k; });
  const outfit = useContext(OutfitContext);
  const h = mascotHeight(size, outfit);
  /* смена настроения — мягко: прежняя Инфля растворяется, новая проявляется на её месте (раньше радость
     после ответа по «Дальше» резко, без перехода, сменялась обычным лицом) */
  const [faces, setFaces] = useState(() => [{ mood, id: 0 }]);
  useEffect(() => {
    setFaces((f) => (f[f.length - 1].mood === mood ? f : [f[f.length - 1], { mood, id: f[f.length - 1].id + 1 }]));
  }, [mood]);
  useEffect(() => {
    if (faces.length < 2) return undefined;
    const t = setTimeout(() => setFaces((f) => f.slice(-1)), 320);
    return () => clearTimeout(t);
  }, [faces]);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'flex-end', justifyContent: 'center', width: Math.ceil(size * INFLA_MAX) + 4, height: Math.ceil(h * INFLA_MAX) + 4, flexShrink: 0 }}>
      <span className={`ds-infla ${deflate ? 'deflate' : ''}`} style={{ transform: `scale(${k})` }} data-testid="infla" data-scale={k.toFixed(2)} data-mood={mood}>
        <span className="ds-infla-stack">
          {faces.map((f, i) => (
            <span key={f.id} className={faces.length < 2 ? '' : i === 0 ? 'ds-infla-out' : 'ds-infla-in'} aria-hidden={i < faces.length - 1 ? 'true' : undefined}>
              <Mascot mood={f.mood} size={size} />
            </span>
          ))}
        </span>
      </span>
    </span>
  );
}

/* Сундук юнита: деревянный, с коваными полосами и замком. open — крышка откинута назад (за
   коробом видна её внутренняя сторона), из короба горкой видны монеты и свет; spent — уже открыт
   и пуст. Открытие при animate: крышка складывается к петлям, откинутая встаёт за коробом, монеты
   подскакивают — сундук не поворачивается и не кренится. */
export function Chest({ size = 64, open = false, spent = false, label = 'Сундук', animate = false }) {
  const reduced = useReducedMotion();
  const id = useMemo(() => `chest${Math.random().toString(36).slice(2, 8)}`, []);
  const lid = open || spent;
  const anim = animate && open && !spent && !reduced;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} role="img" aria-label={label} data-testid="chest-art" data-open={String(lid)} style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id={`${id}w`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#B4723A" /><stop offset="1" stopColor="#7A4420" /></linearGradient>
        <linearGradient id={`${id}l`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#C98446" /><stop offset="1" stopColor="#8E5228" /></linearGradient>
        <linearGradient id={`${id}i`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#5A3214" /><stop offset="1" stopColor="#7E4A22" /></linearGradient>
        <radialGradient id={`${id}g`} cx="50%" cy="60%" r="60%"><stop offset="0" stopColor="#FFF1B8" stopOpacity=".95" /><stop offset="1" stopColor="#FFD24A" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="32" cy="58.5" rx="25" ry="3.2" fill="#000" opacity=".12" />
      {/* откинутая крышка — за коробом: видна её внутренняя сторона */}
      {lid && (
        <g className={anim ? 'ds-lid-on' : ''} data-part="lid-open">
          <path d="M8 30 L11 9 Q32 4 53 9 L56 30 Z" fill={`url(#${id}i)`} stroke="#3B2210" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M12 12 Q32 8 52 12" stroke="#A86A36" strokeWidth="1" fill="none" opacity=".7" />
          <path d="M16 30 L17 9.6 L21 9 L20 30 Z M44 30 L43 9 L47 9.6 L48 30 Z" fill="#4E4A45" stroke="#2C2A27" strokeWidth=".7" />
        </g>
      )}
      {/* свет и горка монет над коробом */}
      {lid && !spent && <ellipse cx="32" cy="24" rx="27" ry="17" fill={`url(#${id}g)`} className={reduced ? '' : 'ds-chest-glow'} />}
      {lid && !spent && [[14, 30, 0.30], [20, 28.4, 0.36], [26, 27.2, 0.42], [32, 26.6, 0.34], [38, 27.2, 0.40], [44, 28.4, 0.32], [50, 30, 0.38], [23, 25.6, 0.48], [32, 24.8, 0.52], [41, 25.6, 0.46], [28, 23.6, 0.58], [36, 23.6, 0.56]].map(([x, y, d], k) => (
        <ellipse key={k} cx={x} cy={y} rx="3.8" ry="2" fill="#E3B53C" stroke="#94700F" strokeWidth=".7" className={anim ? 'ds-coin-pop' : ''} style={anim ? { '--d': `${d}s` } : undefined} />
      ))}
      {/* короб; открытый — сверху тёмная щель внутрь */}
      <rect x="7" y="30" width="50" height="27" rx="3" fill={`url(#${id}w)`} stroke="#3B2210" strokeWidth="1.6" />
      {lid && <path d="M8.5 31 H55.5 V33.4 H8.5 Z" fill={spent ? '#2A170A' : '#4A2810'} />}
      <path d="M7 38 H57 M7 49 H57" stroke="#5C3416" strokeWidth=".9" opacity=".55" />
      {/* кованые полосы и уголки */}
      <rect x="15" y="30" width="5" height="27" fill="#5E5A55" stroke="#2C2A27" strokeWidth=".8" />
      <rect x="44" y="30" width="5" height="27" fill="#5E5A55" stroke="#2C2A27" strokeWidth=".8" />
      {[[17.5, 34], [17.5, 53], [46.5, 34], [46.5, 53]].map(([x, y], k) => <circle key={k} cx={x} cy={y} r=".9" fill="#C8C2B8" />)}
      {/* замок: у открытого — отщёлкнут (дужка поднята) */}
      <rect x="27.5" y="33" width="9" height="10" rx="1.6" fill="#D9A92E" stroke="#6E4E0A" strokeWidth="1" />
      <path d="M32 36.4 a1.4 1.4 0 1 1 0.01 0 M32 37.6 V40.4" stroke="#3B2A08" strokeWidth="1.3" strokeLinecap="round" fill="#3B2A08" />
      {/* закрытая крышка — сводом над коробом; при открытии складывается к петлям */}
      {(!lid || anim) && (
        <g className={anim ? 'ds-lid-off' : ''} data-part="lid-closed">
          <path d="M7 30 V22 Q7 12 32 12 Q57 12 57 22 V30 Z" fill={`url(#${id}l)`} stroke="#3B2210" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M9 21 Q32 13 55 21" stroke="#E2A866" strokeWidth="1.2" fill="none" opacity=".6" />
          <path d="M15 30 V18.5 Q17 15 20 14.4 V30 Z M44 14.4 Q47 15 49 18.5 V30 H44 Z" fill="#5E5A55" stroke="#2C2A27" strokeWidth=".8" />
          <rect x="29" y="27" width="6" height="5" rx="1" fill="#D9A92E" stroke="#6E4E0A" strokeWidth=".8" />
        </g>
      )}
    </svg>
  );
}

/* монеты в конце урока — вместо конфетти; при «уменьшить движение» их нет.
   Слой монет — прямо в <body>, а не внутри экрана, который их запустил (пункт владельца 28.11, п. 6: в пыльной витрине
   дождь начинался в нижней плашке и, обрываясь, начинался заново на весь экран — плашка «Блестит!» въезжала с transform,
   и position: fixed считался от неё, а не от окна). Экран закрылся или «Дальше» — монеты не исчезают разом, а гаснут
   за 0,45 с. Правила — свой <style> в <head> (COIN_CSS): ART_CSS уходит вместе с экраном. */
const coinStyle = () => {
  if (typeof document === 'undefined' || document.getElementById('ds-coins-css')) return;
  const st = document.createElement('style'); st.id = 'ds-coins-css'; st.textContent = COIN_CSS; document.head.appendChild(st);
};
export function CoinShower({ n = 26, seed = 1 }) {
  const reduced = useReducedMotion();
  const [bits] = useState(() => {
    let x = seed * 9301 + 49297;
    const rnd = () => { x = (x * 9301 + 49297) % 233280; return x / 233280; };
    return Array.from({ length: n }, () => ({
      left: `${Math.round(rnd() * 96)}%`, dx: `${Math.round((rnd() - 0.5) * 120)}px`, spin: `${Math.round(360 + rnd() * 1080)}deg`,
      t: `${(1.5 + rnd() * 1.2).toFixed(2)}s`, d: `${(rnd() * 0.5).toFixed(2)}s`,
    }));
  });
  useEffect(() => {
    if (reduced || typeof document === 'undefined' || !document.body) return undefined;
    coinStyle();
    const box = document.createElement('div');
    box.className = 'ds-coins'; box.setAttribute('aria-hidden', 'true'); box.setAttribute('data-testid', 'coins');
    bits.forEach((b) => {
      const i = document.createElement('i');
      i.style.left = b.left; i.style.setProperty('--dx', b.dx); i.style.setProperty('--spin', b.spin); i.style.setProperty('--t', b.t); i.style.setProperty('--d', b.d);
      box.appendChild(i);
    });
    document.body.appendChild(box);
    return () => {
      box.removeAttribute('data-testid'); box.classList.add('ds-coins-out');
      setTimeout(() => box.remove(), 500);
    };
  }, [reduced, bits]);
  return null;
}

// счёт с прокруткой до value; при «уменьшить движение» — сразу итог
export function CountUp({ value, prefix = '', duration = 900 }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  const raf = useRef(0);
  useEffect(() => {
    if (reduced || typeof requestAnimationFrame === 'undefined') { setShown(value); return undefined; }
    const t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / duration); setShown(Math.round(value * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf.current = requestAnimationFrame(step); };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [value, reduced, duration]);
  return <span data-value={value}>{prefix}{shown}</span>;
}
