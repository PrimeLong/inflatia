import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import poster from './percent.webp';
import './kinetic.css';

export function CourseHero({ onPath, title, level, children, welcome = false, active = true }) {
  const host = useRef(null);
  const surface = useRef(null);
  const [reduce, setReduce] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (!welcome) return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduce(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, [welcome]);
  const still = reduce || !active || !welcome;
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
          const size = Math.min(640, Math.ceil(canvas.clientWidth * devicePixelRatio));
          canvas.width = canvas.height = Math.max(256, size);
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
    <div ref={host} className={welcome ? 'kx-hero kx-hello' : 'kx-hero'} data-testid="course-hero" data-still={still} data-level={level}>
      <div className="kx-copy">
        <div className="kx-label">{welcome ? 'Интерактивный курс' : 'Следующий урок'}</div>
        {welcome ? <>
          <h2 className="kx-title">Экономика <em>в движении</em></h2>
          <p>Меняйте цены, управляйте бизнесом и смотрите, как ваши решения влияют на рынок.</p>
          {children}
        </> : <>
          <div className="kx-title">{title || 'Путь по экономике'}</div>
          <button type="button" className="kx-start" onClick={onPath}>Открыть путь <ArrowUpRight size={19} aria-hidden="true" /></button>
        </>}
      </div>
      {welcome && <div className="kx-art" aria-hidden="true">
        <i /><i />
        <canvas ref={surface} width="640" height="640" />
        <img src={poster} alt="" />
      </div>}
    </div>
  );
}
