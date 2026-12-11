'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ensurePin, getJSON, money, send } from '@/lib/client';
import { Avatar, Busy, Icon, RollingNumber, Sheet } from '@/components/ui';

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const short = (s) => new Date(s + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const dayTitle = (d) => {
  const x = new Date(d), n = new Date(), y = new Date(); y.setDate(n.getDate() - 1);
  if (x.toDateString() === n.toDateString()) return 'Today';
  if (x.toDateString() === y.toDateString()) return 'Yesterday';
  return x.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: x.getFullYear() === n.getFullYear() ? undefined : 'numeric' });
};

// Quick date ranges, worked out on the phone's own calendar.
function preset(key) {
  const n = new Date();
  if (key === 'this-month') return { from: ymd(new Date(n.getFullYear(), n.getMonth(), 1)), to: ymd(new Date(n.getFullYear(), n.getMonth() + 1, 0)) };
  if (key === 'last-month') return { from: ymd(new Date(n.getFullYear(), n.getMonth() - 1, 1)), to: ymd(new Date(n.getFullYear(), n.getMonth(), 0)) };
  if (key === '30-days') { const f = new Date(n); f.setDate(n.getDate() - 29); return { from: ymd(f), to: ymd(n) }; }
  if (key === 'this-year') return { from: `${n.getFullYear()}-01-01`, to: `${n.getFullYear()}-12-31` };
  return { from: '', to: '' };
}
const PRESETS = [['this-month', 'This month'], ['last-month', 'Last month'], ['30-days', 'Last 30 days'], ['this-year', 'This year']];
const Chevron = () => <svg className="caret" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const TYPES = [{ k: 'all', l: 'All' }, { k: 'out', l: 'Expenses' }, { k: 'in', l: 'Money in' }];

export default function Activity({ members }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const qc = useQueryClient();

  // Filters live in the address, so a filtered view can be shared or reopened.
  const f = { q: sp.get('q') || '', type: sp.get('type') || 'all', person: sp.get('person') || '', from: sp.get('from') || '', to: sp.get('to') || '' };
  // Builds on the address as it is right now, so a delayed search update can't undo a newer change.
  const setF = (patch) => {
    const now = Object.fromEntries(new URLSearchParams(window.location.search));
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...now, ...patch })) if (v && !(k === 'type' && v === 'all')) next.set(k, v);
    router.replace(next.size ? `${path}?${next}` : path, { scroll: false });
  };

  // Search waits for a short pause in typing.
  const [text, setText] = useState(f.q);
  useEffect(() => { setText(f.q); }, [f.q]);
  useEffect(() => {
    if (text.trim() === f.q) return;
    const t = setTimeout(() => setF({ q: text.trim() }), 300);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const key = ['entries', f.q, f.type, f.person, f.from, f.to];
  const list = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => {
      const p = new URLSearchParams();
      for (const k of ['q', 'type', 'person', 'from', 'to']) if (f[k]) p.set(k, f[k]);
      if (pageParam) p.set('cursor', pageParam);
      return getJSON(`/api/entries?${p}`);
    },
    initialPageParam: '',
    getNextPageParam: (last) => last.next || undefined,
  });
  const items = useMemo(() => (list.data?.pages || []).flatMap((p) => p.items), [list.data]);
  const totals = list.data?.pages[0]?.totals;
  const typeIdx = Math.max(0, TYPES.findIndex((t) => t.k === f.type));
  const days = useMemo(() => {
    const g = [];
    for (const x of items) {
      const k = new Date(x.date).toDateString(), last = g[g.length - 1];
      if (last && last.k === k) last.items.push(x); else g.push({ k, date: x.date, items: [x] });
    }
    return g;
  }, [items]);

  // Load the next 30 when the end of the list comes near.
  const end = useRef(null);
  useEffect(() => {
    const el = end.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => {
      if (e[0].isIntersecting && list.hasNextPage && !list.isFetchingNextPage) list.fetchNextPage();
    }, { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [list.hasNextPage, list.isFetchingNextPage, list.fetchNextPage, items.length]);

  const [sheet, setSheet] = useState(null); // 'person' | 'date'
  const [picked, setPicked] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [custom, setCustom] = useState({ from: f.from, to: f.to });

  // Delete shows at once, is undone if saving fails, then everything refreshes.
  const del = useMutation({
    mutationFn: (x) => send(`/api/${x.kind === 'in' ? 'deposits' : 'expenses'}/${x.id}`, 'DELETE'),
    onMutate: async (x) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData(key);
      qc.setQueryData(key, (d) => d && {
        ...d,
        pages: d.pages.map((p, i) => ({
          ...p,
          items: p.items.filter((y) => !(y.id === x.id && y.kind === x.kind)),
          totals: i === 0 && p.totals ? { count: p.totals.count - 1, in: p.totals.in - (x.kind === 'in' ? x.amount : 0), out: p.totals.out - (x.kind === 'out' ? x.amount : 0) } : p.totals,
        })),
      });
      return before;
    },
    onError: (err, _x, before) => { qc.setQueryData(key, before); alert(`Not saved: ${err.message}`); },
    onSettled: () => {
      if (qc.isMutating() > 1) return;
      for (const k of ['entries', 'month', 'months']) qc.invalidateQueries({ queryKey: [k] });
      router.refresh();
    },
  });
  async function remove(x) {
    if (!confirm('Delete this entry? This cannot be undone.')) return;
    setDeleting(true);
    try { await ensurePin(); } catch (e) { setDeleting(false); return alert(e.message); }
    setDeleting(false);
    setPicked(null);
    del.mutate(x);
  }

  const personName = f.person === 'fund' ? 'Mess fund' : members.find((m) => m._id === f.person)?.name;
  const presetOn = PRESETS.find(([k]) => { const r = preset(k); return r.from === f.from && r.to === f.to; });
  const dateLabel = !f.from && !f.to ? 'Any date' : presetOn ? presetOn[1] : `${f.from ? short(f.from) : '…'} – ${f.to ? short(f.to) : '…'}`;
  const filtered = f.q || f.type !== 'all' || f.person || f.from || f.to;

  return (
    <>
      <div className="topbar"><span className="hello">All entries</span>
        {filtered && <button className="link-btn" onClick={() => { setText(''); router.replace(path, { scroll: false }); }}>Clear</button>}
      </div>
      <h1 className="large-title">Activity</h1>

      <div className="searchbar">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search items, people, notes" aria-label="Search" enterKeyHint="search" />
        {text && <button className="x" onClick={() => setText('')} aria-label="Clear search">✕</button>}
      </div>

      <div className={`type-tabs t-${f.type}`} role="tablist" aria-label="Type">
        <span className="tt-glider" style={{ transform: `translateX(${typeIdx * 100}%)` }} aria-hidden="true" />
        {TYPES.map(({ k, l }) => (
          <button key={k} role="tab" aria-selected={f.type === k} className={`tt ${f.type === k ? 'on' : ''}`} onClick={() => f.type !== k && setF({ type: k })}>
            <span className="tt-l">{l}</span>
          </button>
        ))}
      </div>

      <div className="chips">
        <button className={`chip ${f.from || f.to ? 'on' : ''}`} onClick={() => { setCustom({ from: f.from, to: f.to }); setSheet('date'); }}>
          <Icon.history size={16} />{dateLabel}<Chevron /></button>
        <button className={`chip ${f.person ? 'on' : ''}`} onClick={() => setSheet('person')}>
          <Icon.people size={16} />{personName || 'Anyone'}<Chevron /></button>
      </div>

      {totals && (
        <div className="totals-line">
          <span>{totals.count} {totals.count === 1 ? 'entry' : 'entries'}</span>
          {f.type !== 'out' && <span className="in">In <RollingNumber quick value={totals.in} /></span>}
          {f.type !== 'in' && <span className="out">Out <RollingNumber quick value={totals.out} /></span>}
        </div>
      )}

      {list.isPending ? (
        <div className="group">{[0, 1, 2, 3, 4].map((i) => <div className="cell skel" key={i}><span className="sk-av" /><div className="body"><span className="sk-l" /><span className="sk-s" /></div></div>)}</div>
      ) : list.isError ? (
        <div className="empty"><b>Couldn’t load entries</b>{list.error.message}<br /><button className="btn blue" onClick={() => list.refetch()}>Try again</button></div>
      ) : items.length === 0 ? (
        <div className="empty"><b>{filtered ? 'Nothing matches' : 'No entries yet'}</b>{filtered ? 'Try another search or a wider date range.' : 'Deposits and expenses will show up here.'}</div>
      ) : (
        <>
          {days.map((g) => (
            <div key={g.k}>
              <div className="group-label">{dayTitle(g.date)}</div>
              <div className="group">
                {g.items.map((x) => (
                  <button className="cell" key={x.kind + x.id} onClick={() => setPicked(x)}>
                    {x.kind === 'in' ? <Avatar name={x.title} /> : <span className="ticon out"><Icon.bag size={20} /></span>}
                    <div className="body"><div className="t">{x.title}</div><div className="s">{x.who}</div></div>
                    <div className={`v ${x.kind}`}>{x.kind === 'in' ? '+' : '−'}{money(x.amount)}</div>
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div ref={end} className="list-end">
            {list.isFetchingNextPage ? <><span className="spin dark" aria-hidden="true" />Loading more…</>
              : list.hasNextPage ? <button className="link-btn" onClick={() => list.fetchNextPage()}>Load more</button>
              : <span>That’s everything</span>}
          </div>
        </>
      )}

      {sheet === 'date' && (
        <Sheet title="Date range" onClose={() => setSheet(null)}>
          <div className="group">
            {[['', 'Any date'], ...PRESETS].map(([k, l]) => {
              const r = preset(k), on = r.from === f.from && r.to === f.to;
              return <button key={k || 'any'} className="cell opt" onClick={() => { setF(r); setSheet(null); }}><div className="body"><div className="t">{l}</div>
                {k && <div className="s">{short(r.from)} – {short(r.to)}</div>}</div>{on && <span className="tick">✓</span>}</button>;
            })}
          </div>
          <div className="flabel">Custom range</div>
          <div className="form-group" style={{ marginTop: 0 }}>
            <label className="frow"><span>From</span><input type="date" value={custom.from} max={custom.to || undefined} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} /></label>
            <label className="frow"><span>To</span><input type="date" value={custom.to} min={custom.from || undefined} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} /></label>
          </div>
          <div className="btn-row one">
            <button className="btn blue" disabled={!custom.from && !custom.to}
              onClick={() => { const [a, b] = custom.from && custom.to && custom.from > custom.to ? [custom.to, custom.from] : [custom.from, custom.to]; setF({ from: a, to: b }); setSheet(null); }}>Show these dates</button>
          </div>
        </Sheet>
      )}

      {sheet === 'person' && (
        <Sheet title="Person" onClose={() => setSheet(null)}>
          <div className="group sheet-scroll">
            {[{ _id: '', name: 'Anyone' }, { _id: 'fund', name: 'Mess fund' }, ...members].map((m) => (
              <button key={m._id || 'any'} className="cell opt" onClick={() => { setF({ person: m._id }); setSheet(null); }}>
                {m._id === 'fund' ? <span className="ticon out"><Icon.wallet size={20} /></span> : m._id ? <Avatar name={m.name} /> : <span className="ticon out"><Icon.people size={20} /></span>}
                <div className="body"><div className="t">{m.name}</div>{m._id && m._id !== 'fund' && !m.active && <div className="s">Away</div>}</div>
                {f.person === m._id && <span className="tick">✓</span>}
              </button>
            ))}
          </div>
        </Sheet>
      )}

      {picked && (
        <Sheet title={picked.kind === 'in' ? 'Deposit' : 'Expense'} onClose={() => setPicked(null)}>
          <div className="detail-top">
            {picked.kind === 'in' ? <div className="center"><Avatar name={picked.title} /></div> : <span className="ticon out"><Icon.bag size={26} /></span>}
            <div className={`big ${picked.kind}`}><RollingNumber prefix={picked.kind === 'in' ? '+' : '−'} value={picked.amount} /></div>
            <div className="what">{picked.title}</div>
            <div className="when">{new Date(picked.date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
          </div>
          <div className="group">
            <div className="kv"><span>Type</span><b>{picked.kind === 'in' ? 'Money in' : 'Expense'}</b></div>
            <div className="kv"><span>{picked.kind === 'in' ? 'Note' : 'Paid'}</span><b>{picked.who}</b></div>
            <div className="kv"><span>Month</span><b>{new Date(picked.month + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b></div>
          </div>
          <div className="btn-row">
            <button className="btn gray" onClick={() => setPicked(null)}>Done</button>
            <button className={`btn red ${deleting ? 'loading' : ''}`} disabled={deleting} onClick={() => remove(picked)}><Busy on={deleting} text="Checking…">Delete</Busy></button>
          </div>
        </Sheet>
      )}
    </>
  );
}
