import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Pause, Play } from 'lucide-react';
import poster from './percent.webp';
import './kinetic.css';

export function CourseHero({ onPath, title, welcome = false, active = true }) {
  const host = useRef(null);
  const surface = useRef(null);
  const [paused, setPaused] = useState(() => {
    try { return localStorage.getItem('ems-pause-motion') === '1'; } catch { return false; }
  });
  const [reduce, setReduce] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduce(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  const still = paused || reduce || !active;
  useEffect(() => {
    if (still) return undefined;
    const el = host.current, canvas = surface.current;
    let frame, renderer, closed = false, visible = false, loading = false;
    let x = 0, y = 0, dx = 0, dy = 0, t = 0, last = 0;
    const move = (e) => {
      const r = el.getBoundingClientRect();
      dx = 2 * (e.clientX - r.left) / r.width - 1;
      dy = 2 * (e.clientY - r.top) / r.height - 1;
    };
    const reset = () => { dx = 0; dy = 0; };
    const tick = (now) => {
      if (now - last >= 32) {
        t += Math.min(60, now - last) / 1000;
        last = now;
        x += (dx - x) * .14;
        y += (dy - y) * .14;
        renderer.draw(t, x, y);
        canvas.dataset.ready = 'true';
      }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      if (!visible || closed || document.hidden) return;
      if (renderer) frame = requestAnimationFrame(tick);
      else if (!loading) {
        loading = true;
        import('./kinetic-render.js').then(({ createSculpture }) => {
          if (closed) return;
          renderer = createSculpture(canvas);
          if (renderer) sync();
        }).catch(() => {}); // при недоступном модуле остаётся статичная версия
      }
    };
    const hide = () => { delete canvas.dataset.ready; cancelAnimationFrame(frame); };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(el);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', reset);
    canvas.addEventListener('webglcontextlost', hide);
    document.addEventListener('visibilitychange', sync);
    return () => {
      closed = true;
      observer.disconnect();
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', reset);
      canvas.removeEventListener('webglcontextlost', hide);
      document.removeEventListener('visibilitychange', sync);
      hide();
      renderer?.dispose();
    };
  }, [still]);
  return (
    <div ref={host} className={welcome ? 'kx-hero kx-hello' : 'kx-hero'} data-testid="course-hero" data-still={still}>
      <div className="kx-copy">
        <div className="kx-label">{welcome ? 'Интерактивный курс' : 'Путь · Экономика'}</div>
        <div className="kx-title">Экономика <em>в движении</em></div>
        {welcome ? <p>Меняйте решения компаний и смотрите, как это влияет на рынок.</p> : <>
          {title && <p>Дальше — {title}</p>}
          <button type="button" className="kx-start" onClick={onPath}>Открыть путь <ArrowUpRight size={19} aria-hidden="true" /></button>
        </>}
      </div>
      <div className="kx-art" aria-hidden="true">
        <i /><i />
        <canvas ref={surface} width="512" height="512" />
        <img src={poster} alt="" />
      </div>
      {!reduce && <button type="button" className="kx-pause" aria-label={paused ? 'Включить анимацию' : 'Остановить анимацию'}
        onClick={() => {
          try { localStorage.setItem('ems-pause-motion', paused ? '0' : '1'); } catch { /* на время сеанса */ }
          setPaused(!paused);
        }}>{paused ? <Play size={15} /> : <Pause size={15} />}</button>}
    </div>
  );
}
