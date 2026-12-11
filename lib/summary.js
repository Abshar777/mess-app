import { connectDB } from './db';
import { Member, Deposit, Expense } from './models';
import { monthOf } from './month';

const round = (n) => Math.round(n * 100) / 100;

export async function getSummary(month) {
  await connectDB();
  const [members, deposits, expenses] = await Promise.all([
    Member.find().sort({ name: 1 }).lean(),
    Deposit.find({ month }).sort({ date: -1 }).lean(),
    Expense.find({ month }).sort({ date: -1 }).lean(),
  ]);

  const names = Object.fromEntries(members.map((m) => [String(m._id), m.name]));
  const depositBy = {};
  for (const d of deposits) depositBy[d.member] = (depositBy[d.member] || 0) + d.amount;

  // Split among people who were members in this month, plus anyone who deposited this month.
  const joined = (m) => m.joinedMonth || monthOf(m.createdAt) || '0000-00';
  const left = (m) => m.leftMonth || (m.active === false ? monthOf(m.updatedAt) : null);
  const inMonth = (m) => joined(m) <= month && (!left(m) || month < left(m));
  const included = members.filter((m) => inMonth(m) || depositBy[m._id]);
  const totalDeposit = deposits.reduce((s, d) => s + d.amount, 0);
  const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);
  const share = included.length ? totalSpent / included.length : 0;

  return {
    month,
    totalDeposit: round(totalDeposit),
    totalSpent: round(totalSpent),
    balance: round(totalDeposit - totalSpent),
    share: round(share),
    members: included.map((m) => {
      const dep = depositBy[m._id] || 0;
      return { id: String(m._id), name: m.name, deposit: round(dep), share: round(share), due: round(dep - share) };
    }),
    deposits: deposits.map((d) => ({
      id: String(d._id), memberId: String(d.member), memberName: names[d.member] || 'Removed member',
      amount: d.amount, date: d.date, note: d.note || '',
    })),
    expenses: expenses.map((e) => ({
      id: String(e._id), item: e.item, amount: e.amount, date: e.date,
      paidById: e.paidBy ? String(e.paidBy) : '', paidByName: e.paidBy ? names[e.paidBy] || 'Removed member' : '',
    })),
  };
}
