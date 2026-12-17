import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

// Уроки и ответы Инфли используют одну безопасную конфигурацию KaTeX.
export function Tex({ tex, display = false }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode: display, throwOnError: false, strict: 'ignore',
        output: 'htmlAndMathml', trust: false, maxSize: 20, maxExpand: 500,
      });
    } catch { return null; }
  }, [tex, display]);
  if (!html) return <span>{tex}</span>;
  if (display) return <div className="tb-math" dangerouslySetInnerHTML={{ __html: html }} />;
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}
