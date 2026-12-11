'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { currentMonth, send } from '@/lib/client';
import { Avatar, Busy, Icon, Sheet } from '@/components/ui';

const monthLabel = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleString('en-GB', { month: 'short', year: 'numeric' }); };

export default function Members({ list }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState(null);
  const [name, setName] = useState('');
  const [joined, setJoined] = useState(currentMonth());
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(null); // 'add' | 'toggle' | 'delete'

  async function run(kind, fn) {
    setBusy(kind);
    try { await fn(); router.refresh(); return true; } catch (e) { setErr(e.message); if (kind !== 'add') alert(e.message); return false; } finally { setBusy(null); }
  }
  async function add(e) {
    e.preventDefault();
    if (!name.trim()) return setErr('Enter a name');
    if (await run('add', () => send('/api/members', 'POST', { name, joinedMonth: joined }))) { setName(''); setAdding(false); }
  }
  const toggle = (m) => run('toggle', () => send(`/api/members/${m._id}`, 'PATCH',
    m.active ? { active: false, leftMonth: currentMonth() } : { active: true, leftMonth: null })).then((ok) => ok && setPicked(null));
  const remove = (m) => confirm(`Delete ${m.name}? This cannot be undone.`) &&
    run('delete', () => send(`/api/members/${m._id}`, 'DELETE')).then((ok) => ok && setPicked(null));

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
              <label className="frow"><span>Name</span><input autoFocus value={name} onChange={(e) => { setName(e.target.value); setErr(''); }} placeholder="Ali" /></label>
              <label className="frow"><span>Joined</span><input type="month" value={joined} onChange={(e) => setJoined(e.target.value || currentMonth())} /></label>
            </div>
            {err && <p className="error">{err}</p>}
            <div className="btn-row one">
              <button className={`btn blue ${busy === 'add' ? 'loading' : ''}`} disabled={!!busy}><Busy on={busy === 'add'} text="Adding…">Add person</Busy></button>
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
          <div className="btn-row">
            <button className={`btn gray ${busy === 'toggle' ? 'loading' : ''}`} disabled={!!busy} onClick={() => toggle(picked)}>
              <Busy on={busy === 'toggle'} text="Saving…">{picked.active ? 'Mark away' : 'Bring back'}</Busy></button>
            <button className={`btn red ${busy === 'delete' ? 'loading' : ''}`} disabled={!!busy} onClick={() => remove(picked)}>
              <Busy on={busy === 'delete'} text="Deleting…">Delete</Busy></button>
          </div>
        </Sheet>
      )}
    </>
  );
}
