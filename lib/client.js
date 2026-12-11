// AED 1,200 · AED 500.50 · −AED 273. Whole dirhams show no fils.
export function money(n) {
  const v = Math.round(Number(n || 0) * 100) / 100;
  const whole = Number.isInteger(v);
  const s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
  return (v < 0 ? '−AED\u00a0' : 'AED\u00a0') + s;
}

export { currentMonth, shiftMonth } from './month';

export const monthLabel = (m) => {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo - 1, 1).toLocaleString('en-GB', { month: 'short', year: 'numeric' });
};

export const dateLabel = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export async function getJSON(url) {
  const res = await fetch(url, { cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not load data');
  return data;
}

const checkPin = (pin) => fetch('/api/pin', { method: 'POST', headers: { 'x-mess-pin': pin } }).then((r) => r.ok);

// Makes sure this device has the right mess PIN before a change is shown on screen.
// Asks once, checks it with the server, and remembers it.
export async function ensurePin() {
  const saved = localStorage.getItem('messPin');
  if (saved) return saved;
  let msg = 'Enter the mess PIN to make changes';
  for (let attempt = 0; attempt < 3; attempt++) {
    const pin = (window.prompt(msg) || '').trim();
    if (!pin) throw new Error('PIN needed to make changes');
    if (await checkPin(pin)) { localStorage.setItem('messPin', pin); return pin; }
    msg = 'Wrong PIN. Enter the mess PIN';
  }
  throw new Error('Wrong PIN');
}

// Sends a change with the saved PIN. Call ensurePin() first.
export async function send(url, method, body) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', 'x-mess-pin': localStorage.getItem('messPin') || '' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) { localStorage.removeItem('messPin'); throw new Error('The PIN has changed. Try again to enter the new one.'); }
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}
