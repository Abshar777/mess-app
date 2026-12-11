export const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const monthLabel = (m) => {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo - 1, 1).toLocaleString('en-IN', { month: 'short', year: 'numeric' });
};

export const dateLabel = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export async function getJSON(url) {
  const res = await fetch(url, { cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not load data');
  return data;
}

// Sends a change. Asks for the mess PIN once and remembers it on this device.
export async function send(url, method, body) {
  let pin = localStorage.getItem('messPin') || '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', 'x-mess-pin': pin },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      localStorage.removeItem('messPin');
      if (attempt === 1) throw new Error('Wrong PIN');
      pin = window.prompt(pin ? 'Wrong PIN. Enter the mess PIN' : 'Enter the mess PIN to make changes') || '';
      if (!pin) throw new Error('PIN needed to make changes');
      localStorage.setItem('messPin', pin);
      continue;
    }
    if (!res.ok) throw new Error(data.error || 'Something went wrong');
    return data;
  }
}
