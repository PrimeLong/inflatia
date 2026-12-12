import { Audio } from './MacroSimulator.jsx';
import React, { useEffect, useRef, useState } from 'react';

export default function VideoLesson() {
  useEffect(() => () => Audio.duck(false), []);
  const dialog = useRef(null);
  const player = useRef(null);
  const [quiz, setQuiz] = useState(false);
  const [choice, choose] = useState(null);
  return <div className="cinema">
    <button type="button" className="cinema-entry" onClick={()=>{
      dialog.current.showModal();
      if (!quiz) player.current.play().catch(()=>{});
    }}>
      <span><small>ВИДЕОУРОК　 /　 01:30</small><strong>Два источника</strong>Как фирмы выбирают выпуск</span>
      <svg className="liquid-waves" viewBox="0 0 340 160" aria-hidden="true" fill="none">
        {Array.from({length:18},(_,i)=><path key={i} d={`M-20 ${151+i*2} C150 ${185-i*6} 200 ${-50+i*8} 370 ${40+i*5}`} stroke={i<10?'#95faff':'#d7c1ff'} opacity={0.15+i*.023} />)}
      </svg>
      <b aria-hidden="true"><svg width="23" height="23" viewBox="0 0 24 24"><path fill="currentColor" d="M6 4Q6 1 9 3L21 10Q24 12 21 14L9 21Q6 23 6 20Z" /></svg></b>
    </button>
    <dialog ref={dialog} aria-label="Два источника" onClose={()=>player.current.pause()}>
      <header>Модель Курно<button type="button" onClick={()=>dialog.current.close()} aria-label="Закрыть видео">×</button></header>
      <video ref={player} controls playsInline preload="none" poster="/cournot.webp?v=3" aria-label="Два источника. Модель Курно с русской озвучкой и субтитрами"
        onPlay={()=>{Audio.duck(true);setQuiz(false);}} onPause={()=>Audio.duck(false)} onEnded={()=>{Audio.duck(false);setQuiz(true);}}>
        <source type="video/mp4" src="/cournot.mp4?v=3" />
        <source type="video/webm" src="/cournot.webm?v=3" />
        <track kind="captions" srcLang="ru" label="Русский" src="/cournot.vtt?v=3" />
      </video>
      {quiz ? <section>
        <h3>Теперь затраты снизились только у второй фирмы. Как сдвинется её линия реакции?</h3>
        {['Вверх','Вниз','Останется на месте'].map((v,i)=><button type="button" aria-pressed={choice===i} key={v} onClick={()=>choose(i)}>{v}</button>)}
        <p role="status">{choice===null?'Выберите ответ.':choice===0?'Верно. При том же выпуске первой фирмы вторая теперь хочет продать больше.':'Зафиксируйте выпуск первой фирмы. Если выпускать стало дешевле, как изменится выгодный второй фирме объём по вертикали?'}</p>
      </section> : <button type="button" onClick={()=>{player.current.pause();setQuiz(true);}}>К вопросу →</button>}
    </dialog>
  </div>;
}
