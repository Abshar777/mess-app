'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from '@/components/ui';

export const TABS = [
  { href: '/', label: 'Home', I: Icon.home },
  { href: '/members', label: 'People', I: Icon.people },
  { href: '/months', label: 'History', I: Icon.history },
];

export default function Nav() {
  const path = usePathname();
  const idx = Math.max(0, TABS.findIndex((t) => t.href === path));
  return (
    <nav className="tabbar" aria-label="Main">
      <span className="tab-glider" style={{ transform: `translateX(${idx * 100}%)` }} aria-hidden="true" />
      {TABS.map(({ href, label, I }, i) => (
        <Link key={href} href={href} className={`tab ${i === idx ? 'on' : ''}`} aria-current={i === idx ? 'page' : undefined}>
          <I size={23} w={i === idx ? 2.2 : 1.8} />{label}
        </Link>
      ))}
    </nav>
  );
}
