// Browser-side copy of the server's month maths (lib/summary.js), used to update the
// screen the moment a change is made. The server refetch afterwards confirms the numbers.
const round = (n) => Math.round(n * 100) / 100;
export const tempId = () => `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

// Recalculate totals, the equal share and everyone's due from deposits and expenses.
function recompute(data, members) {
  const totalDeposit = data.deposits.reduce((s, d) => s + d.amount, 0);
  const totalSpent = data.expenses.reduce((s, e) => s + e.amount, 0);
  const share = members.length ? totalSpent / members.length : 0;
  const depositBy = {};
  for (const d of data.deposits) depositBy[d.memberId] = (depositBy[d.memberId] || 0) + d.amount;
  return {
    ...data,
    totalDeposit: round(totalDeposit),
    totalSpent: round(totalSpent),
    balance: round(totalDeposit - totalSpent),
    share: round(share),
    members: members.map((m) => {
      const dep = depositBy[m.id] || 0;
      return { ...m, deposit: round(dep), share: round(share), due: round(dep - share) };
    }),
  };
}

export function addDeposit(data, d, memberName) {
  const deposits = [{ id: tempId(), memberId: d.member, memberName, amount: d.amount, date: d.date, note: d.note || '', pending: true }, ...data.deposits];
  // Someone who pays in a month is part of that month's split, as on the server.
  const members = data.members.some((m) => m.id === d.member) ? data.members
    : [...data.members, { id: d.member, name: memberName }].sort((a, b) => a.name.localeCompare(b.name));
  return recompute({ ...data, deposits }, members);
}

export function addExpense(data, e, paidByName) {
  const expenses = [{ id: tempId(), item: e.item, amount: e.amount, date: e.date, paidById: e.paidBy || '', paidByName: paidByName || '', pending: true }, ...data.expenses];
  return recompute({ ...data, expenses }, data.members);
}

export function removeEntry(data, kind, id) {
  const next = kind === 'in' ? { ...data, deposits: data.deposits.filter((d) => d.id !== id) } : { ...data, expenses: data.expenses.filter((e) => e.id !== id) };
  return recompute(next, data.members);
}

// History list: shift one month's totals.
export function bumpMonth(list = [], month, field, by) {
  const has = list.some((m) => m.month === month);
  const rows = has ? list : [...list, { month, deposited: 0, spent: 0 }].sort((a, b) => b.month.localeCompare(a.month));
  return rows.map((m) => (m.month === month ? { ...m, [field]: round(m[field] + by) } : m));
}
