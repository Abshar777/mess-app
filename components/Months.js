'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { RollingNumber } from '@/components/ui';
import { getJSON, money } from '@/lib/client';

const label = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleString('en-GB', { month: 'long', year: 'numeric' }); };
const abbr = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleString('en-GB', { month: 'short' }); };

export default function Months({ list: initialData }) {
  const { data: list } = useQuery({ queryKey: ['months'], queryFn: () => getJSON('/api/months'), initialData });
  const byYear = {};
  for (const m of list) (byYear[m.month.slice(0, 4)] ||= []).push(m);
  return (
    <>
      <div className="topbar"><span className="hello">{list.length} months</span></div>
      <h1 className="large-title">History</h1>
      <Link className="see-all" href="/activity" style={{ marginTop: 0, marginBottom: 6 }}>Search all entries</Link>
      {list.length === 0 ? (
        <div className="empty"><b>No history yet</b>Past months will appear here.</div>
      ) : Object.keys(byYear).sort().reverse().map((y) => (
        <div key={y} className="rv">
          <div className="group-label">{y}</div>
          <div className="group">
            {byYear[y].map((m) => {
              const left = m.deposited - m.spent;
              return (
                <Link className="cell mcell" key={m.month} href={`/m/${m.month}`}>
                  <span className="av">{abbr(m.month)}</span>
                  <div className="body"><div className="t">{label(m.month)}</div><div className="s">In {money(m.deposited)} · Out {money(m.spent)}</div></div>
                  <span className={`pill ${left < 0 ? 'neg' : 'pos'}`}><RollingNumber quick value={left} /></span>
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
