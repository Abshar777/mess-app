'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { currentMonth, ensurePin, getJSON, send } from '@/lib/client';
import { tempId } from '@/lib/optimistic';
import { Avatar, Busy, Icon, Sheet } from '@/components/ui';

const monthLabel = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleString('en-GB', { month: 'short', year: 'numeric' }); };

export default function Members({ list: initialData }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { data: list } = useQuery({ queryKey: ['members'], queryFn: () => getJSON('/api/members'), initialData });
  const change = useMutation({
    mutationFn: ({ request }) => request(),
    onMutate: async ({ update }) => {
      await qc.cancelQueries({ queryKey: ['members'] });
      const before = qc.getQueryData(['members']);
      qc.setQueryData(['members'], update);
      return before;
    },
    onError: (err, _vars, before) => { qc.setQueryData(['members'], before); alert(`Not saved: ${err.message}`); },
    onSettled: () => {
      if (qc.isMutating() > 1) return; // wait for the last save in a quick run
      qc.invalidateQueries({ queryKey: ['members'] });
      qc.invalidateQueries({ queryKey: ['month'] }); // who is in each month's split may change
      qc.invalidateQueries({ queryKey: ['entries'] });
      router.refresh();
    },
  });
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState(null);
  const [name, setName] = useState('');
  const [joined, setJoined] = useState(currentMonth());
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(null); // 'add' | 'toggle' | 'delete'

  // Checks the PIN first (spinner on the button), then shows the change at once and saves it.
  async function run(kind, vars) {
    setBusy(kind);
    try { await ensurePin(); } catch (e) { setBusy(null); setErr(e.message); if (kind !== 'add') alert(e.message); return false; }
    setBusy(null);
    change.mutate(vars);
    return true;
  }
  const byName = (a, b) => a.name.localeCompare(b.name);
  async function add(e) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return setErr('Enter a name');
    const body = { name: n, joinedMonth: joined };
    const ok = await run('add', { update: (l) => [...l, { _id: tempId(), ...body, active: true, leftMonth: null, pending: true }].sort(byName),
      request: () => send('/api/members', 'POST', body) });
    if (ok) { setName(''); setAdding(false); }
  }
  const toggle = async (m) => {
    const patch = m.active ? { active: false, leftMonth: currentMonth() } : { active: true, leftMonth: null };
    if (await run('toggle', { update: (l) => l.map((x) => (x._id === m._id ? { ...x, ...patch } : x)),
      request: () => send(`/api/members/${m._id}`, 'PATCH', patch) })) setPicked(null);
  };
  const remove = async (m) => {
    if (!confirm(`Delete ${m.name}? This cannot be undone.`)) return;
    if (await run('delete', { update: (l) => l.filter((x) => x._id !== m._id),
      request: () => send(`/api/members/${m._id}`, 'DELETE') })) setPicked(null);
  };

  const active = list.filter((m) => m.active);
  const away = list.filter((m) => !m.active);
  const Row = (m) => (
    <button className={`cell ${m.active ? '' : 'dim'}`} key={m._id} onClick={() => setPicked(m)}>
      <Avatar name={m.name} />
      <div className="body"><div className="t">{m.name}</div>
        <div className="s">{m.active ? `In the split since ${m.joinedMonth ? monthLabel(m.joinedMonth) : 'the start'}` : `Away since ${m.leftMonth ? monthLabel(m.leftMonth) : 'earlier'}`}</div></div>
      <span className="chev">›</span>
    </button>
  );

  return (
    <>
      <div className="topbar"><span className="hello">{active.length} in the split</span>
        <button className="btn blue pill-btn" onClick={() => { setErr(''); setAdding(true); }}><Icon.plus size={18} w={2.4} />Add</button>
      </div>
      <h1 className="large-title">People</h1>

      {list.length === 0 ? (
        <div className="empty rv"><b>No people yet</b>Add everyone who eats at the mess.<br /><button className="btn blue" onClick={() => setAdding(true)}>Add a person</button></div>
      ) : (
        <>
          <div className="group rv">{active.map(Row)}</div>
          <p className="hint">People share a month’s spending equally from the month they joined.</p>
          {away.length > 0 && (<><div className="group-label">Away</div><div className="group rv">{away.map(Row)}</div></>)}
        </>
      )}

      {adding && (
        <Sheet title="Add a person" onClose={() => setAdding(false)}>
          <form onSubmit={add}>
            <div className="detail-top"><div className="center"><Avatar name={name || '+'} /></div></div>
            <div className="form-group">
              <label className="frow"><span>Name</span><input value={name} onChange={(e) => { setName(e.target.value); setErr(''); }} placeholder="Ali" /></label>
              <label className="frow"><span>Joined</span><input type="month" value={joined} onChange={(e) => setJoined(e.target.value || currentMonth())} /></label>
            </div>
            {err && <p className="error">{err}</p>}
            <div className="btn-row one">
              <button className={`btn blue ${busy === 'add' ? 'loading' : ''}`} disabled={!!busy}><Busy on={busy === 'add'} text="Checking PIN…">Add person</Busy></button>
            </div>
          </form>
        </Sheet>
      )}

      {picked && (
        <Sheet title={picked.name} onClose={() => setPicked(null)}>
          <div className="detail-top">
            <div className="center"><Avatar name={picked.name} /></div>
            <div className="what">{picked.active ? 'In the split' : 'Away'}</div>
            <div className="when">Marking someone away leaves them out from this month on. Past months stay as they were.</div>
          </div>
          <div className="btn-row" style={picked.pending ? { opacity: .5, pointerEvents: 'none' } : undefined}>
            <button className={`btn gray ${busy === 'toggle' ? 'loading' : ''}`} disabled={!!busy} onClick={() => toggle(picked)}>
              <Busy on={busy === 'toggle'} text="Checking…">{picked.active ? 'Mark away' : 'Bring back'}</Busy></button>
            <button className={`btn red ${busy === 'delete' ? 'loading' : ''}`} disabled={!!busy} onClick={() => remove(picked)}>
              <Busy on={busy === 'delete'} text="Checking…">Delete</Busy></button>
          </div>
        </Sheet>
      )}
    </>
  );
}
