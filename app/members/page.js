'use client';
import { useEffect, useState } from 'react';
import { getJSON, send } from '@/lib/client';
import { Avatar, Busy, Icon, Sheet } from '@/components/ui';

export default function Members() {
  const [list, setList] = useState(null);
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState(null);
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(null); // 'add' | 'toggle' | 'delete'

  const load = () => getJSON('/api/members').then(setList).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const open = () => setAdding(true);
    window.addEventListener('mess:add', open);
    return () => window.removeEventListener('mess:add', open);
  }, []);

  async function add(e) {
    e.preventDefault();
    if (!name.trim()) return setErr('Enter a name');
    setBusy('add');
    try { await send('/api/members', 'POST', { name }); await load(); setName(''); setAdding(false); }
    catch (e2) { setErr(e2.message); } finally { setBusy(null); }
  }
  async function toggle(m) {
    setBusy('toggle');
    try { await send(`/api/members/${m._id}`, 'PATCH', { active: !m.active }); await load(); setPicked(null); }
    catch (e) { alert(e.message); } finally { setBusy(null); }
  }
  async function remove(m) {
    if (!confirm(`Delete ${m.name}? This cannot be undone.`)) return;
    setBusy('delete');
    try { await send(`/api/members/${m._id}`, 'DELETE'); await load(); setPicked(null); }
    catch (e) { alert(e.message); } finally { setBusy(null); }
  }

  const active = list ? list.filter((m) => m.active) : [];
  const away = list ? list.filter((m) => !m.active) : [];
  const Row = (m) => (
    <button className={`cell ${m.active ? '' : 'dim'}`} key={m._id} onClick={() => setPicked(m)}>
      <Avatar name={m.name} />
      <div className="body"><div className="t">{m.name}</div><div className="s">{m.active ? 'In the split' : 'Away'}</div></div>
      <span className="chev">›</span>
    </button>
  );

  return (
    <>
      <div className="topbar"><span className="hello">{list ? `${active.length} in the split` : ''}</span>
        <button className="btn blue" style={{ width: 'auto', height: 36, padding: '0 16px', fontSize: 15, borderRadius: 999 }} onClick={() => { setErr(''); setAdding(true); }}>
          <Icon.plus size={18} w={2.4} />Add</button>
      </div>
      <h1 className="large-title">People</h1>
      {err && !adding && <p className="error">{err}</p>}

      {!list ? <div className="skeleton" /> : list.length === 0 ? (
        <div className="empty rv"><b>No people yet</b>Add everyone who eats at the mess.<br /><button className="btn blue" onClick={() => setAdding(true)}>Add a person</button></div>
      ) : (
        <>
          <div className="group rv">{active.map(Row)}</div>
          <p className="hint">Everyone here shares the month’s spending equally.</p>
          {away.length > 0 && (<><div className="group-label">Away</div><div className="group rv">{away.map(Row)}</div></>)}
        </>
      )}

      {adding && (
        <Sheet title="Add a person" onClose={() => setAdding(false)}>
          <form onSubmit={add}>
            <div className="detail-top"><div style={{ display: 'flex', justifyContent: 'center' }}><Avatar name={name || '+'} /></div></div>
            <div className="form-group"><label className="frow"><span>Name</span><input autoFocus value={name} onChange={(e) => { setName(e.target.value); setErr(''); }} placeholder="Ali" /></label></div>
            {err && <p className="error">{err}</p>}
            <div className="btn-row" style={{ gridTemplateColumns: '1fr' }}><button className={`btn blue ${busy === 'add' ? 'loading' : ''}`} disabled={!!busy}><Busy on={busy === 'add'} text="Adding…">Add person</Busy></button></div>
          </form>
        </Sheet>
      )}

      {picked && (
        <Sheet title={picked.name} onClose={() => setPicked(null)}>
          <div className="detail-top">
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}><Avatar name={picked.name} /></div>
            <div className="what">{picked.active ? 'In the split' : 'Away'}</div>
            <div className="when">Away people aren’t counted in the share. Their past records stay.</div>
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
