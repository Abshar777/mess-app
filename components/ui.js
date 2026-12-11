'use client';
import { useEffect, useRef, useState } from 'react';
import { money } from '@/lib/client';

const S = (p) => (props) => <svg viewBox="0 0 24 24" width={props.size || 22} height={props.size || 22} fill="none" stroke="currentColor" strokeWidth={props.w || 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{p}</svg>;
export const Icon = {
  home: S(<><path d="M3.5 10.5 12 4l8.5 6.5" /><path d="M5.5 9v10a1 1 0 0 0 1 1h4v-5.5h3V20h4a1 1 0 0 0 1-1V9" /></>),
  people: S(<><circle cx="9" cy="8" r="3.3" /><path d="M3 19.5c.7-3.2 3-5 6-5s5.3 1.8 6 5" /><path d="M16 5a3 3 0 0 1 0 6M18 14.6c1.7.6 2.7 2.2 3 4.9" /></>),
  history: S(<><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" /><path d="M3.5 4.5v4h4M12 7.5V12l3 2" /></>),
  plus: S(<path d="M12 5v14M5 12h14" />),
  in: S(<path d="M12 5v14M6 13l6 6 6-6" />),
  out: S(<path d="M12 19V5M6 11l6-6 6 6" />),
  bag: S(<><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></>),
  wallet: S(<><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10h18M16 14.5h2" /></>),
};

const COLORS = ['#0070e0', '#34c759', '#ff9500', '#af52de', '#ff2d55', '#5ac8fa', '#5856d6', '#ff6b35', '#30b0c7', '#a2845e'];
export const colorFor = (s = '') => COLORS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
export const initials = (s = '') => s.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
export const Avatar = ({ name, sm }) => <span className={`av ${sm ? 'sm' : ''}`} style={{ background: colorFor(name) }}>{initials(name)}</span>;

export function CountUp({ value, className }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now(), a = from.current, b = value, dur = 800;
    let raf;
    const tick = (t) => {
      const p = Math.min(1, (t - start) / dur), e = 1 - Math.pow(1 - p, 4);
      setShown(p < 1 ? Math.round(a + (b - a) * e) : b); // land on the exact value
      if (p < 1) raf = requestAnimationFrame(tick); else from.current = b;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  const [cur, num] = money(shown).split('\u00a0');
  return <div className={className}><span className="cur">{cur}</span>{num}</div>;
}

// iOS-style bottom sheet. It only closes from the ✕ button or by dragging the top part down.
export function Sheet({ title, onClose, children }) {
  const [dy, setDy] = useState(0);
  const [closing, setClosing] = useState(false);
  const drag = useRef(null);

  const close = () => { if (closing) return; setClosing(true); setTimeout(onClose, 300); };

  const onDown = (e) => {
    if (e.target.closest('button')) return;
    drag.current = { y: e.clientY, t: performance.now() };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e) => {
    if (!drag.current) return;
    const d = e.clientY - drag.current.y;
    setDy(d > 0 ? d : d / 6); // resist pulling up
  };
  const onUp = (e) => {
    if (!drag.current) return;
    const d = e.clientY - drag.current.y, speed = d / Math.max(1, performance.now() - drag.current.t);
    drag.current = null;
    if (d > 120 || (d > 40 && speed > 0.6)) close(); else setDy(0);
  };
  // Tapping outside does not close it: the sheet dips a little and springs back.
  const tapOutside = () => { if (drag.current || closing) return; setDy(14); setTimeout(() => setDy(0), 140); };

  // Pin the page behind the sheet so iPhone Safari can't shift it when the keyboard opens.
  useEffect(() => {
    const y = window.scrollY;
    const b = document.body.style;
    Object.assign(b, { position: 'fixed', top: `-${y}px`, left: '0', right: '0', width: '100%', overflow: 'hidden' });
    return () => {
      Object.assign(b, { position: '', top: '', left: '', right: '', width: '', overflow: '' });
      window.scrollTo(0, y);
    };
  }, []);


  const dragging = drag.current && dy !== 0;
  return (
    <>
      <div className={`scrim ${closing ? 'closing' : ''}`} onClick={tapOutside} style={!closing && dy > 0 ? { opacity: Math.max(0.2, 1 - dy / 400) } : undefined} />
      <div className={`sheet ${closing ? 'closing' : ''} `} role="dialog" aria-modal="true" aria-label={title}
        style={dy ? { transform: `translateY(${dy}px)`, transition: dragging ? 'none' : undefined } : undefined}>
        <div className="sheet-drag" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className="grab-zone"><div className="grab" /></div>
          <div className="sheet-h"><h3>{title}</h3><button className="close" onClick={close} aria-label="Close">✕</button></div>
        </div>
        {children}
      </div>
    </>
  );
}

// Button label that swaps to a spinner while something is saving.
export const Busy = ({ on, text, children }) => (on ? <><span className="spin" aria-hidden="true" />{text}</> : children);
