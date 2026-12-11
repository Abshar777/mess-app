// Month helpers shared by server and browser. Months are 'YYYY-MM' strings.
export const TZ = process.env.NEXT_PUBLIC_MESS_TZ || 'Asia/Dubai';
export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function currentMonth(tz = TZ) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit' }).formatToParts(new Date());
  return `${p.find((x) => x.type === 'year').value}-${p.find((x) => x.type === 'month').value}`;
}
export const monthOf = (d) => (d ? new Date(d).toISOString().slice(0, 7) : null);
export const shiftMonth = (m, by) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + by, 1));
  return d.toISOString().slice(0, 7);
};
