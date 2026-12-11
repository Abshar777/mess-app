'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ensurePin, getJSON, send, shiftMonth } from '@/lib/client';
import { addDeposit, addExpense, bumpMonth, removeEntry } from '@/lib/optimistic';
import { Avatar, Busy, CountUp, Icon, RollingNumber, Sheet } from '@/components/ui';

const pad2 = (n) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const monthShort = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleString('en-GB', { month: 'short', year: 'numeric' }); };
const monthLong = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleString('en-GB', { month: 'long' }); };
const dayTitle = (d) => {
  const x = new Date(d), n = new Date(), y = new Date(); y.setDate(n.getDate() - 1);
  if (x.toDateString() === n.toDateString()) return 'Today';
  if (x.toDateString() === y.toDateString()) return 'Yesterday';
  return x.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
};
// Short names for the pickers: first name, or the full name when two people share a first name.
const withLabels = (list) => {
  const first = (n) => n.trim().split(/\s+/)[0];
  const count = {};
  for (const p of list) count[first(p.name)] = (count[first(p.name)] || 0) + 1;
  return list.map((p) => ({ ...p, label: count[first(p.name)] > 1 ? p.name : first(p.name) }));
};
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

// Server data seeds the query cache. A change shows at once (setQueryData), is saved,
// rolled back if saving fails, then confirmed by a refetch and a refresh of the cached page.
export default function Dashboard({ month, data: initialData, members: initialMembers }) {
  const router = useRouter();
  const qc = useQueryClient();
  const monthKey = ['month', month];
  const { data } = useQuery({ queryKey: monthKey, queryFn: () => getJSON(`/api/summary?month=${month}`), initialData });
  const { data: allMembers } = useQuery({ queryKey: ['members'], queryFn: () => getJSON('/api/members'), initialData: initialMembers });
  // People still being saved can't be picked yet: they have no real id until the server answers.
  const people = useMemo(() => withLabels(allMembers.filter((m) => m.active && !m.pending)), [allMembers]);

  const change = useMutation({
    mutationFn: ({ request }) => request(),
    onMutate: async ({ update, months }) => {
      await Promise.all([qc.cancelQueries({ queryKey: monthKey }), qc.cancelQueries({ queryKey: ['months'] })]);
      const before = { month: qc.getQueryData(monthKey), months: qc.getQueryData(['months']) };
      qc.setQueryData(monthKey, update);
      if (months) qc.setQueryData(['months'], (list) => list && months(list));
      return before;
    },
    onError: (err, _vars, before) => {
      qc.setQueryData(monthKey, before.month);
      if (before.months) qc.setQueryData(['months'], before.months);
      alert(`Not saved: ${err.message}`);
    },
    onSettled: () => {
      // Refresh only once the last save in a quick run has finished, so numbers don't jump back.
      if (qc.isMutating() > 1) return;
      qc.invalidateQueries({ queryKey: ['month'] });
      qc.invalidateQueries({ queryKey: ['months'] });
      qc.invalidateQueries({ queryKey: ['entries'] });
      router.refresh();
    },
  });

  function saveEntry(kind, body) {
    if (kind === 'deposit') {
      const name = people.find((p) => p._id === body.member)?.name || 'Member';
      change.mutate({ update: (d) => addDeposit(d, body, name), months: (l) => bumpMonth(l, month, 'deposited', body.amount),
        request: () => send('/api/deposits', 'POST', body) });
    } else {
      const name = people.find((p) => p._id === body.paidBy)?.name || '';
      change.mutate({ update: (d) => addExpense(d, body, name), months: (l) => bumpMonth(l, month, 'spent', body.amount),
        request: () => send('/api/expenses', 'POST', body) });
    }
  }
  const [sheet, setSheet] = useState(null); // 'pick' | 'deposit' | 'expense'
  const [preset, setPreset] = useState('');
  const [picked, setPicked] = useState(null);
  const [person, setPerson] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [hello, setHello] = useState('');

  useEffect(() => { setHello(greeting()); }, []);
  useEffect(() => {
    router.prefetch(`/m/${shiftMonth(month, -1)}`);
    router.prefetch(`/m/${shiftMonth(month, 1)}`);
  }, [month, router]);

  const go = (by) => router.push(`/m/${shiftMonth(month, by)}`, { scroll: false });
  const openForm = (kind, memberId = '') => { setPreset(memberId); setSheet(kind); };

  const days = useMemo(() => {
    const all = [
      ...data.expenses.map((e) => ({ ...e, kind: 'out', title: e.item, who: e.paidByName ? `Paid by ${e.paidByName}` : 'From mess fund' })),
      ...data.deposits.map((d) => ({ ...d, kind: 'in', title: d.memberName, who: d.note || 'Deposit' })),
    ].sort((a, b) => new Date(b.date) - new Date(a.date));
    const groups = [];
    for (const x of all.slice(0, 5)) { // latest 5 here; the Activity page has everything
      const k = new Date(x.date).toDateString(), last = groups[groups.length - 1];
      if (last && last.k === k) last.items.push(x); else groups.push({ k, date: x.date, items: [x] });
    }
    return groups;
  }, [data]);

  async function remove(x) {
    if (!confirm('Delete this entry? This cannot be undone.')) return;
    setDeleting(true);
    try { await ensurePin(); } catch (e) { setDeleting(false); return alert(e.message); }
    setDeleting(false);
    setPicked(null);
    change.mutate({ update: (d) => removeEntry(d, x.kind, x.id),
      months: (l) => bumpMonth(l, month, x.kind === 'in' ? 'deposited' : 'spent', -x.amount),
      request: () => send(`/api/${x.kind === 'in' ? 'deposits' : 'expenses'}/${x.id}`, 'DELETE') });
  }

  const used = data.totalDeposit ? data.totalSpent / data.totalDeposit : 0;

  return (
    <>
      <div className="topbar">
        <span className="hello">{hello}</span>
        <div className="month-pill">
          <button onClick={() => go(-1)} aria-label="Previous month">‹</button>
          <span>{monthShort(month)}</span>
          <button onClick={() => go(1)} aria-label="Next month">›</button>
        </div>
      </div>
      <h1 className="large-title">Mess</h1>

      <section className="balance rv">
        <div className="lbl">Balance · {monthLong(month)}</div>
        <CountUp value={data.balance} className={`amt ${data.balance < 0 ? 'neg' : ''}`} />
        <div className="bar"><i className={used > 1 ? 'over' : ''} style={{ width: `${Math.min(100, used * 100)}%` }} /></div>
        <div className="meta"><span>{Math.round(used * 100)}% spent</span><span><RollingNumber quick value={data.share} /> per person</span></div>
        <div className="split">
          <div><small>Deposited</small><b><RollingNumber value={data.totalDeposit} /></b></div>
          <div><small>Spent</small><b><RollingNumber value={data.totalSpent} /></b></div>
        </div>
      </section>

      <div className="quick rv" style={{ animationDelay: '.05s' }}>
        <button className="qa primary" onClick={() => openForm('deposit')}><span className="ic"><Icon.in /></span>Add money</button>
        <button className="qa" onClick={() => openForm('expense')}><span className="ic"><Icon.bag /></span>Expense</button>
        <Link className="qa" href="/members"><span className="ic"><Icon.people /></span>People</Link>
        <Link className="qa" href="/months"><span className="ic"><Icon.history /></span>History</Link>
      </div>

      <section className="section rv" style={{ animationDelay: '.1s' }}>
        <div className="section-h"><h2>Who owes</h2><span className="sub">Deposit minus share</span></div>
        {data.members.length === 0 ? (
          <div className="empty"><b>No people yet</b>Add everyone who eats at the mess.<br /><Link href="/members" className="btn blue">Add people</Link></div>
        ) : (
          <div className="group">
            {data.members.map((m) => (
              <button className="cell" key={m.id} onClick={() => setPerson(m)}>
                <Avatar name={m.name} />
                <div className="body"><div className="t">{m.name}</div><div className="s">Paid <RollingNumber quick value={m.deposit} /></div></div>
                <span className={`pill ${m.due < 0 ? 'neg' : m.due > 0 ? 'pos' : 'zero'}`}>
                  {m.due < 0 ? <>Owes <RollingNumber quick value={-m.due} /></> : m.due > 0 ? <>Gets <RollingNumber quick value={m.due} /></> : 'Settled'}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="section rv" style={{ animationDelay: '.15s' }}>
        <div className="section-h"><h2>Activity</h2><button className="link" onClick={() => setSheet('pick')}>Add</button></div>
        {days.length === 0 ? (
          <div className="empty"><b>Nothing yet for {monthLong(month)}</b>Deposits and expenses will show up here.</div>
        ) : days.map((g) => (
          <div key={g.k}>
            <div className="group-label">{dayTitle(g.date)}</div>
            <div className="group">
              {g.items.map((x) => (
                <button className="cell" key={x.kind + x.id} onClick={() => setPicked(x)}>
                  {x.kind === 'in' ? <Avatar name={x.title} /> : <span className="ticon out"><Icon.bag size={20} /></span>}
                  <div className="body"><div className="t">{x.title}</div><div className="s">{x.who}</div></div>
                  <div className={`v ${x.kind}`}><RollingNumber quick prefix={x.kind === 'in' ? '+' : '−'} value={x.amount} /></div>
                </button>
              ))}
            </div>
          </div>
        ))}
        {data.deposits.length + data.expenses.length > 0 && <Link className="see-all" href="/activity">See all activity</Link>}
      </section>

      {sheet === 'pick' && (
        <Sheet title="Add to the mess" onClose={() => setSheet(null)}>
          <div className="choose">
            <button className="choice" onClick={() => openForm('deposit')}>
              <span className="ticon in"><Icon.in /></span><span><b>Money in</b><small>Someone paid into the kitty</small></span>
            </button>
            <button className="choice" onClick={() => openForm('expense')}>
              <span className="ticon out"><Icon.bag /></span><span><b>Expense</b><small>Something was bought for the mess</small></span>
            </button>
          </div>
        </Sheet>
      )}

      {(sheet === 'deposit' || sheet === 'expense') && (
        <Sheet title={sheet === 'deposit' ? 'Add money' : 'Add expense'} onClose={() => setSheet(null)}>
          <EntryForm kind={sheet} month={month} people={people} preset={preset}
            onSave={(body) => { setSheet(null); saveEntry(sheet, body); }} />
        </Sheet>
      )}

      {picked && (
        <Sheet title={picked.kind === 'in' ? 'Deposit' : 'Expense'} onClose={() => setPicked(null)}>
          <div className="detail-top">
            {picked.kind === 'in' ? <div className="center"><Avatar name={picked.title} /></div>
              : <span className="ticon out"><Icon.bag size={26} /></span>}
            <div className={`big ${picked.kind}`}><RollingNumber prefix={picked.kind === 'in' ? '+' : '−'} value={picked.amount} /></div>
            <div className="what">{picked.title}</div>
            <div className="when">{new Date(picked.date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
          </div>
          <div className="group">
            <div className="kv"><span>Type</span><b>{picked.kind === 'in' ? 'Money in' : 'Expense'}</b></div>
            <div className="kv"><span>{picked.kind === 'in' ? 'Note' : 'Paid'}</span><b>{picked.who}</b></div>
            <div className="kv"><span>Month</span><b>{monthLong(month)}</b></div>
          </div>
          <div className="btn-row">
            <button className="btn gray" onClick={() => setPicked(null)}>Done</button>
            <button className={`btn red ${deleting ? 'loading' : ''}`} disabled={deleting || picked.pending} onClick={() => remove(picked)}><Busy on={deleting} text="Checking…">{picked.pending ? 'Saving…' : 'Delete'}</Busy></button>
          </div>
        </Sheet>
      )}

      {person && (
        <Sheet title={person.name} onClose={() => setPerson(null)}>
          <div className="detail-top">
            <div className="center"><Avatar name={person.name} /></div>
            <div className="big" style={{ color: person.due < 0 ? 'var(--red)' : 'var(--green)' }}><RollingNumber prefix={person.due > 0 ? '+' : ''} value={person.due} /></div>
            <div className="when">{person.due < 0 ? 'Still needs to pay' : person.due > 0 ? 'Will get this back' : 'All settled'} for {monthLong(month)}</div>
          </div>
          <div className="group">
            <div className="kv"><span>Deposited</span><b><RollingNumber quick value={person.deposit} /></b></div>
            <div className="kv"><span>Share of spending</span><b><RollingNumber quick value={person.share} /></b></div>
          </div>
          <div className="btn-row one">
            <button className="btn blue" onClick={() => { const id = person.id; setPerson(null); openForm('deposit', id); }}>Add money from {person.name.split(' ')[0]}</button>
          </div>
        </Sheet>
      )}
    </>
  );
}

function EntryForm({ kind, month, people, preset, onSave }) {
  const isDeposit = kind === 'deposit';
  const [v, setV] = useState({ member: isDeposit ? preset : '', paidBy: '', item: '', amount: '', date: today(), note: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k, val) => { setV((o) => ({ ...o, [k]: val })); setErr(''); };
  const who = isDeposit ? 'member' : 'paidBy';

  async function submit(e) {
    e.preventDefault();
    const amount = Number(v.amount);
    if (!(amount > 0)) return setErr('Enter an amount more than 0');
    if (isDeposit && !v.member) return setErr('Choose who is paying');
    if (!isDeposit && !v.item.trim()) return setErr('Enter what was bought');
    setBusy(true);
    try { await ensurePin(); } catch (e2) { setErr(e2.message); setBusy(false); return; }
    onSave(isDeposit
      ? { member: v.member, amount, month, date: v.date, note: v.note }
      : { item: v.item.trim(), amount, paidBy: v.paidBy, month, date: v.date });
  }

  return (
    <form onSubmit={submit}>
      <div className="amount-entry">
        <label><span className="cur">AED</span>
          <input type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" value={v.amount}
            style={{ width: `${Math.max(1, String(v.amount).length) + 0.4}ch` }}
            onChange={(e) => set('amount', e.target.value)} aria-label="Amount" /></label>
        <div className="for">{monthLong(month)} {month.slice(0, 4)}</div>
      </div>

      <div className="flabel">{isDeposit ? 'Who is paying' : 'Paid by'}</div>
      <div className="people-pick">
        {!isDeposit && (
          <button type="button" className={`pp ${!v.paidBy ? 'on' : ''}`} onClick={() => set('paidBy', '')}>
            <span className="av fund"><Icon.wallet size={22} /></span>Mess fund
          </button>
        )}
        {people.map((p) => (
          <button type="button" key={p._id} className={`pp ${v[who] === p._id ? 'on' : ''}`} onClick={() => set(who, p._id)}>
            <Avatar name={p.name} />{p.label}
          </button>
        ))}
        {people.length === 0 && <span className="hint">Add people first on the People tab.</span>}
      </div>

      <div className="form-group">
        {!isDeposit && <label className="frow"><span>Item</span><input value={v.item} onChange={(e) => set('item', e.target.value)} placeholder="Rice and oil" /></label>}
        <label className="frow"><span>Date</span><input type="date" value={v.date} onChange={(e) => set('date', e.target.value)} /></label>
        {isDeposit && <label className="frow"><span>Note</span><input value={v.note} onChange={(e) => set('note', e.target.value)} placeholder="Optional" /></label>}
      </div>

      {err && <p className="error">{err}</p>}
      <div className="btn-row one">
        <button className={`btn blue ${busy ? 'loading' : ''}`} disabled={busy}><Busy on={busy} text="Checking PIN…">{isDeposit ? 'Add money' : 'Add expense'}</Busy></button>
      </div>
    </form>
  );
}
