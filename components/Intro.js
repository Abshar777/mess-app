'use client';
import { useEffect, useRef, useState } from 'react';

// Opening screen, shown once per app launch (sessionStorage).
// "Mess" draws itself in white on blue while 3D food icons float behind it.
// Icons can be dragged and thrown; they bounce off the edges and slow down.
// Icons: Microsoft Fluent Emoji 3D (MIT), see public/intro/LICENSE.txt.

const FOODS = ['stuffed-flatbread', 'falafel', 'pot-of-food', 'curry-rice', 'hot-beverage', 'cooked-rice', 'flatbread',
  'dumpling', 'teacup-without-handle', 'cooking', 'poultry-leg', 'steaming-bowl', 'banana', 'red-apple'];

const rand = (a, b) => a + Math.random() * (b - a);

export default function Intro() {
  const [phase, setPhase] = useState('play'); // play | ready | leaving | gone
  const root = useRef(null);
  const els = useRef([]);
  const bodies = useRef([]);
  const drag = useRef(null);

  // Skip if already seen this launch (the inline script in layout hides it before paint).
  useEffect(() => {
    if (sessionStorage.getItem('introSeen')) { setPhase('gone'); return; }
    document.body.style.overflow = 'hidden';
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = setTimeout(() => setPhase((p) => (p === 'play' ? 'ready' : p)), reduced ? 600 : 2700);
    return () => clearTimeout(t);
  }, []);

  // Physics loop: positions are written straight to the DOM, not React state.
  // Runs once; the loop keeps going through 'ready' and 'leaving' and stops on unmount.
  useEffect(() => {
    const box = root.current;
    if (!box) return;
    const W = box.clientWidth, H = box.clientHeight;
    bodies.current = FOODS.map((_, i) => {
      const depth = rand(0.55, 1); // nearer = bigger, sharper, faster
      const size = Math.round((W < 500 ? 46 : 60) * (0.7 + depth * 0.6));
      return {
        x: rand(0, W - size), y: rand(0, H - size), size, depth,
        vx: rand(-0.35, 0.35) * depth, vy: rand(-0.35, 0.35) * depth,
        rot: rand(-25, 25), vr: rand(-0.25, 0.25), delay: i * 60,
      };
    });
    bodies.current.forEach((b, i) => {
      const el = els.current[i];
      if (!el) return;
      el.style.width = `${b.size}px`;
      el.style.zIndex = String(Math.round(b.depth * 10));
    });
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf, last = performance.now();
    const step = (now) => {
      const dt = Math.min(32, now - last) / 16.67; last = now;
      const w = box.clientWidth, h = box.clientHeight;
      bodies.current.forEach((b, i) => {
        const el = els.current[i];
        if (!el) return;
        if (!reduced && drag.current?.i !== i) {
          b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt;
          // Thrown icons slow down towards a gentle drift.
          const speed = Math.hypot(b.vx, b.vy), drift = 0.3 * b.depth;
          if (speed > drift) { b.vx *= 0.985; b.vy *= 0.985; b.vr *= 0.985; }
          if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx) * 0.8; }
          if (b.x > w - b.size) { b.x = w - b.size; b.vx = -Math.abs(b.vx) * 0.8; }
          if (b.y < 0) { b.y = 0; b.vy = Math.abs(b.vy) * 0.8; }
          if (b.y > h - b.size) { b.y = h - b.size; b.vy = -Math.abs(b.vy) * 0.8; }
        }
        el.style.transform = `translate3d(${b.x}px, ${b.y}px, 0) rotate(${b.rot}deg)`;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const onDown = (i) => (e) => {
    e.preventDefault();
    const b = bodies.current[i];
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { i, ox: e.clientX - b.x, oy: e.clientY - b.y, lx: e.clientX, ly: e.clientY, lt: performance.now(), vx: 0, vy: 0 };
    els.current[i].classList.add('grab');
  };
  const onMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const b = bodies.current[d.i], now = performance.now(), dt = Math.max(1, now - d.lt);
    b.x = e.clientX - d.ox; b.y = e.clientY - d.oy;
    d.vx = ((e.clientX - d.lx) / dt) * 16.67; d.vy = ((e.clientY - d.ly) / dt) * 16.67;
    b.rot += d.vx * 0.4;
    d.lx = e.clientX; d.ly = e.clientY; d.lt = now;
  };
  const onUp = () => {
    const d = drag.current;
    if (!d) return;
    const b = bodies.current[d.i];
    const cap = 40;
    b.vx = Math.max(-cap, Math.min(cap, d.vx)); b.vy = Math.max(-cap, Math.min(cap, d.vy));
    b.vr = b.vx * 0.3;
    els.current[d.i]?.classList.remove('grab');
    drag.current = null;
  };

  const start = () => {
    if (phase === 'leaving') return;
    sessionStorage.setItem('introSeen', '1');
    setPhase('leaving');
    setTimeout(() => window.dispatchEvent(new Event('intro:done')), 450);
    setTimeout(() => { document.body.style.overflow = ''; setPhase('gone'); }, 900);
  };

  if (phase === 'gone') return null;

  return (
    <div ref={root} className={`intro ${phase}`} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} aria-label="Welcome to Mess">
      {FOODS.map((f, i) => (
        <img key={f} ref={(el) => (els.current[i] = el)} src={`/intro/${f}.webp`} alt="" draggable={false}
          className="food" onPointerDown={onDown(i)}
          style={{ '--d': `${300 + i * 70}ms` }} />
      ))}

      <div className="intro-center">
        <svg className="intro-word" viewBox="0 0 520 220" role="img" aria-label="Mess">
          {/* One continuous pen stroke, written left to right. */}
          <path pathLength="1" d="M28 178 C48 168 60 120 72 70 C78 48 92 50 90 78 C88 110 80 150 78 172
            C90 120 104 70 122 62 C140 56 140 90 136 120 C133 145 130 160 130 172
            C142 120 158 70 178 64 C198 58 196 95 192 125 C188 150 190 172 206 172
            C222 172 236 160 246 150 C270 140 286 122 278 108 C270 96 246 104 240 128
            C234 152 252 176 276 172 C296 168 308 152 316 140 C322 128 326 112 330 104
            C334 122 352 138 348 158 C344 176 318 178 310 166 C330 176 360 160 374 140
            C380 128 384 112 388 104 C392 122 410 138 406 158 C402 176 376 178 368 166
            C390 182 440 170 492 120" />
        </svg>
        <p className="intro-tag">Your mess, sorted every month</p>
      </div>

      <button className="intro-start" onClick={start}>Tap to start <span aria-hidden="true">→</span></button>
      <p className="intro-hint">Drag the food around</p>
    </div>
  );
}
