'use client';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { TABS } from '@/components/Nav';

// Picks a slide direction from the tab order. Re-mounts of the same page reuse it.
const last = { path: null, idx: null, dir: 'fade' };

function directionFor(path) {
  if (path === last.path) return last.dir;
  const idx = Math.max(0, TABS.findIndex((t) => t.href === path));
  const dir = last.idx === null || last.idx === idx ? 'fade' : idx > last.idx ? 'fwd' : 'back';
  Object.assign(last, { path, idx, dir });
  return dir;
}

export default function Template({ children }) {
  const path = usePathname();
  const [dir] = useState(() => directionFor(path));
  return <div className={`page page-${dir}`}>{children}</div>;
}
