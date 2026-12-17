import React from 'react';

// Ячейки двух сгенерированных листов иллюстраций в порядке чтения.
const ATLAS = [
  {
    image: 'classics', columns: 4, rows: 2,
    books: ['smith-wealth', 'ricardo-principles', 'marshall-principles', 'bastiat-seen',
      'bastiat-candles', 'hume-essays', 'keynes-peace', 'keynes-tract'],
  },
  {
    image: 'industry', columns: 3, rows: 2,
    books: ['jevons-coal', 'smith-wages', 'say-treatise', 'smith-price', 'franklin-wealth', 'cournot-wealth'],
  },
];

const artOf = Object.fromEntries(ATLAS.flatMap(({ image, columns, rows, books }) => books.map((id, index) => [
  id,
  {
    '--book-image': `url(/book-art/${image}.webp)`,
    '--book-scale': `${columns * 100}% ${rows * 100}%`,
    '--book-position': `${(index % columns) / (columns - 1) * 100}% ${Math.floor(index / columns) / (rows - 1) * 100}%`,
    '--book-aspect': (3 * rows) / (2 * columns),
  },
])));

export function BookArt({ book, progress }) {
  const art = artOf[book.id];
  if (!art) return null;
  return <span className="book-art" aria-hidden="true" style={{ ...art, '--book-revealed': `${Math.round(progress * 100)}%` }}>
    <span className="book-art-preview" />
    <span className="book-art-ink" />
  </span>;
}
