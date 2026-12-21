import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { useInView } from 'motion/react';
import './kifu.css';

type Locale = 'EN' | 'CN';

// One 9×9 record shared by the running diagram, chapter markers and replay.
// Columns omit I. Rows count up from the bottom of the board.
const columns = 'ABCDEFGHJ';
const moves = [
  ['hero',       'G7', '首页', 'Home'],
  ['about',      'C4', '关于我', 'About Me'],
  ['experience', 'D6', '经历', 'Experience'],
  ['framework',  'G3', '思考', 'Approach'],
  ['projects',   'F4', '项目', 'Projects'],
  ['education',  'E4', '教育', 'Education'],
  ['life',       'D5', '生活', 'Life'],
  ['contact',    'F3', '联系', 'Contact'],
].map(([id, point, CN, EN], i) => ({
  id, point, CN, EN, x: (columns.indexOf(point[0]) + 1) * 10,
  y: (10 - Number(point[1])) * 10, number: i + 1, white: i % 2 === 1
}));

const sites = [30, 70];
const ticks = Array.from({ length: 9 }, (_, i) => 10 * (i + 1));
const pad = (n: number) => String(n).padStart(2, '0');
const moveLabel = (index: number, lang: Locale) =>
  lang === 'CN' ? `第 ${pad(index + 1)} 手` : `Move ${pad(index + 1)}`;

export function goToChapter(id: string) {
  const scroller = document.querySelector<HTMLElement>('[data-scroll-container]');
  const chapter = document.getElementById(id);
  if (!scroller || !chapter) return;
  const top = chapter.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
  scroller.scrollTo({
    top: id === 'hero' ? 0 : top,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
  });
}

function useChapter(container: React.RefObject<HTMLDivElement | null>) {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    const scroller = container.current;
    if (!scroller) return;
    const sections = moves.map(m => document.getElementById(m.id)!);
    let frame = 0;
    const measure = () => {
      frame = 0;
      const line = scroller.getBoundingClientRect().top + scroller.clientHeight * .4;
      let index = sections.length - 1;
      if (scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight > 2) {
        while (index > 0 && sections[index].getBoundingClientRect().top > line) index--;
      }
      setCurrent(index);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(schedule);
    [scroller, ...sections].forEach(el => observer.observe(el));
    scroller.addEventListener('scroll', schedule, { passive: true });
    measure();
    return () => {
      scroller.removeEventListener('scroll', schedule);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [container]);
  return current;
}

function Grid({ coords = false }: { coords?: boolean }) {
  return (
    <svg className="k-grid" viewBox="0 0 100 100" aria-hidden="true">
      <g stroke="currentColor" strokeWidth=".18" fill="none">
        {ticks.map(n => <path key={n} d={`M10 ${n}H90M${n} 10V90`} />)}
      </g>
      <g fill="currentColor">
        {sites.map(x => sites.map(y => <circle key={x + '-' + y} cx={x} cy={y} r=".72"/>))}
        <circle cx="50" cy="50" r=".72"/>
      </g>
      {coords && <g className="k-coords" textAnchor="middle">
        {ticks.map((n, i) => <React.Fragment key={n}>
          <text x={n} y="96.5">{columns[i]}</text>
          <text x="4.4" y={n + 1}>{9 - i}</text>
        </React.Fragment>)}
      </g>}
    </svg>
  );
}

function Stone({ index, numbered = false }: { index: number; numbered?: boolean }) {
  const m = moves[index];
  return <span className={`k-stone ${m.white ? 'k-white' : 'k-black'}`} aria-hidden="true">
    {numbered && m.number}
  </span>;
}

// A chapter's score is also its visual signature on paper and photographs.
export function ChapterMark({ index, lang, dark = false }: { index: number; lang: Locale; dark?: boolean }) {
  const move = moves[index];
  const ref = useRef<HTMLDivElement>(null);
  const placed = useInView(ref, { amount: .55 });
  return <div ref={ref} className={'chapter-mark' + (dark ? ' is-dark' : '') + (placed ? ' placed' : '')} aria-hidden="true">
    <span className="chapter-point"><Stone index={index}/></span>
    <span>{moveLabel(index, lang)}</span><i/><span>{move.point}</span>
  </div>;
}

interface BoardProps {
  current: number;
  lang: Locale;
  onSelect?: (index: number) => void;
  onPreview?: (index: number) => void;
  steps?: { title: string }[];
  mini?: boolean;
}

function Board({ current, lang, onSelect, onPreview, steps, mini = false }: BoardProps) {
  const count = steps?.length ?? moves.length;
  return (
    <div className={'k-board' + (mini ? ' k-mini' : '')} aria-hidden={mini || undefined}>
      <Grid coords={!mini}/>
      {moves.slice(0, count).map((move, i) => {
        const point = { left: move.x + '%', top: move.y + '%' };
        if (mini) return i <= current && <span key={move.id} style={point} className="k-hit"><Stone index={i}/></span>;
        const label = steps ? steps[i].title : move[lang];
        return <button key={move.id} type="button" style={point}
          className={'k-hit' + (i > current ? ' waiting' : '') + (i === current ? ' latest' : '')}
          title={label} aria-label={`${moveLabel(i, lang)} · ${move.point} · ${label}`}
          onPointerEnter={e => { if (e.pointerType === 'mouse') onPreview?.(i); }}
          onFocus={e => { if (e.target.matches(':focus-visible')) onPreview?.(i); }}
          onClick={() => onSelect?.(i)}>
          <Stone index={i} numbered />
        </button>;
      })}
    </div>
  );
}

// The opening is a cropped, unnumbered view of the same position.
export function BoardArt({ count = moves.length }: { count?: number }) {
  return <div className="k-art" aria-hidden="true">
    <Grid/>
    {moves.slice(0, count).map((move, i) =>
      <span key={move.id} className="k-hit" style={{left: move.x+'%', top: move.y+'%', animationDelay: (i * .095 + .2) + 's'}}>
        <Stone index={i} />
      </span>
    )}
  </div>;
}

type NavProps = {
  lang: Locale;
  onLanguage: (language: Locale) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  container: React.RefObject<HTMLDivElement | null>;
};

export function KifuNavigation({ lang, onLanguage, container, open, setOpen }: NavProps) {
  const current = useChapter(container);
  const [preview, setPreview] = useState<number | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const cn = lang === 'CN';
  const shown = preview ?? current;
  useEffect(() => {
    if (!open) { setPreview(null); return; }
    if (!wrap.current?.contains(document.activeElement)) {
      trigger.current?.focus({preventScroll:true});
    }
    const outside = (e: Event) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); trigger.current?.focus({ preventScroll: true }); }
    };
    document.addEventListener('keydown', escape);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('keydown', escape);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open, setOpen]);
  const jump = (i: number) => {
    if (open) trigger.current?.focus({ preventScroll: true });
    setOpen(false);
    goToChapter(moves[i].id);
  };
  return <nav aria-label={cn ? '网站导航' : 'Site navigation'} className="k-nav">
    <div className="k-nav-row">
      <button className="k-wordmark" type="button" onClick={() => jump(0)} aria-current={current === 0 ? 'location' : undefined} data-section="hero">
        <span className="k-pair"><Stone index={0}/><Stone index={1}/></span>
        JOE DENG
      </button>
      <div className="k-links">
        {moves.map((m,i) => i > 0 && <button key={m.id} type="button"
          data-section={m.id} aria-current={current === i ? 'location' : undefined}
          onClick={() => jump(i)}>{m[lang]}</button>)}
      </div>
      <div className="k-actions">
        <div className="k-locales">
          <button type="button" lang="zh-CN" aria-pressed={cn} onClick={() => onLanguage('CN')}>中</button>
          <span aria-hidden="true">/</span>
          <button type="button" lang="en" aria-pressed={!cn} onClick={() => onLanguage('EN')}>EN</button>
        </div>
        <div ref={wrap} className="k-disclosure">
          <button className="kifu-trigger" type="button" ref={trigger}
            aria-label={cn ? `棋谱目录，第 ${current+1} 手，${moves[current].CN}` : `Go chapter index, move ${current+1}, ${moves[current].EN}`}
            aria-controls={open ? 'chapter-record' : undefined} aria-expanded={open}
            onClick={() => { setPreview(null); setOpen(!open); }}>
            <Board current={current} lang={lang} mini/>
            <span className="k-trigger-title">{cn ? '棋谱' : 'Index'}</span>
            <span className="k-trigger-number">{pad(current+1)}<span> / 08</span></span>
            {open ? <X size={14}/> : <ChevronDown size={14}/>}
          </button>
          {open && <div className="k-panel" id="chapter-record" onPointerLeave={() => setPreview(null)}>
            <div className="k-panel-diagram">
              <Board current={shown} lang={lang} onSelect={jump} onPreview={setPreview}/>
            </div>
            <div className="k-panel-list">
              {moves.map((m,i) =>
                <button type="button" key={m.id} data-jump={m.id}
                  aria-current={current===i ? 'location' : undefined} className={shown===i ? 'shown' : ''}
                  onFocus={() => setPreview(i)} onPointerEnter={e => {if(e.pointerType === 'mouse') setPreview(i);}}
                  onClick={() => jump(i)}>
                  <span className="k-no">{pad(i+1)}</span><span>{m[lang]}</span><span className="k-code">{m.point}</span>
                </button>
              )}
            </div>
          </div>}
        </div>
      </div>
    </div>
  </nav>;
}

export function Replay({ lang }: {lang: Locale}) {
  const [hover, setHover] = useState<number | null>(null);
  return <div className="k-replay" onMouseLeave={() => setHover(null)}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setHover(null); }}>
    <Board current={hover ?? 7} lang={lang} onPreview={setHover} onSelect={i=>goToChapter(moves[i].id)}/>
    <div className="k-replay-caption">
      {hover === null ? (lang === 'CN' ? '点选棋子，回看各章' : 'Select a stone to revisit a chapter')
        : `${moveLabel(hover, lang)}  ·  ${moves[hover][lang]}`}
    </div>
  </div>;
}

type Step = {title: string; short: string; body: string};

export function ReadingBoard({ lang, steps, title }: { lang: Locale; steps: Step[]; title: string }) {
  const [active, setActive] = useState(0);
  return <div className="k-reading">
    <div className="k-reading-copy">
      <h2>{title}</h2>
      <div className="k-reading-list">
        {steps.map((step, i) =>
          <div key={i} className={active === i ? 'chosen' : ''}>
            <button type="button" aria-expanded={active===i} aria-controls={'reading'+i}
              onClick={() => setActive(i)}
              onPointerEnter={e => {if (e.pointerType === 'mouse') setActive(i);}}
              onFocus={e => {if(e.target.matches(':focus-visible')) setActive(i);}}>
              <Stone index={i}/><span className="k-no">{pad(i+1)}</span>
              <h3>{step.title}</h3>
              <span className="k-reading-short">{step.short}</span>
            </button>
            <div id={'reading'+i} aria-hidden={active !== i} className="k-answer">
              <div><p>{step.body}</p></div>
            </div>
          </div>
        )}
      </div>
    </div>
    <div className="k-reading-board">
      <Board steps={steps} current={active} lang={lang} onSelect={setActive} onPreview={setActive}/>
    </div>
  </div>;
}
