'use client';
import { usePathname } from 'next/navigation';
import { TABS } from '@/components/Nav';

// Remembers the last tab so the new page slides in from the right side.
let lastIndex = null;

export default function Template({ children }) {
  const path = usePathname();
  const idx = Math.max(0, TABS.findIndex((t) => t.href === path));
  const dir = lastIndex === null || lastIndex === idx ? 'fade' : idx > lastIndex ? 'fwd' : 'back';
  lastIndex = idx;
  return <div className={`page page-${dir}`}>{children}</div>;
}
