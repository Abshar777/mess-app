'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getJSON, money } from '@/lib/client';

const label = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' }); };
const abbr = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleString('en-IN', { month: 'short' }); };

export default function Months() {
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { getJSON('/api/months').then(setList).catch((e) => setErr(e.message)); }, []);

  const byYear = {};
  for (const m of list || []) (byYear[m.month.slice(0, 4)] ||= []).push(m);

  return (
    <>
      <div className="topbar"><span className="hello">{list ? `${list.length} months` : ''}</span></div>
      <h1 className="large-title">History</h1>
      {err && <p className="error">{err}</p>}
      {!list ? <div className="skeleton" /> : list.length === 0 ? (
        <div className="empty"><b>No history yet</b>Past months will appear here.</div>
      ) : Object.keys(byYear).sort().reverse().map((y) => (
        <div key={y} className="rv">
          <div className="group-label">{y}</div>
          <div className="group">
            {byYear[y].map((m) => {
              const left = m.deposited - m.spent;
              return (
                <Link className="cell mcell" key={m.month} href={`/?month=${m.month}`}>
                  <span className="av">{abbr(m.month)}</span>
                  <div className="body"><div className="t">{label(m.month)}</div><div className="s">In {money(m.deposited)} · Spent {money(m.spent)}</div></div>
                  <span className={`pill ${left < 0 ? 'neg' : 'pos'}`}>{money(left)}</span>
                  <span className="chev">›</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}
