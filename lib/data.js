import { unstable_cache } from 'next/cache';
import { connectDB } from './db';
import { Member, Deposit, Expense } from './models';
import { getSummary } from './summary';

// Every page reads through this cache. Any write calls revalidateTag('mess'),
// so pages are served from Vercel's cache until something actually changes.
export const TAG = 'mess';

const plainMember = (m) => ({
  _id: String(m._id), name: m.name, active: m.active !== false,
  joinedMonth: m.joinedMonth || null, leftMonth: m.leftMonth || null,
});

export const getMembers = unstable_cache(async () => {
  await connectDB();
  return (await Member.find().sort({ name: 1 }).lean()).map(plainMember);
}, ['members-v1'], { tags: [TAG] });

export const getMonth = unstable_cache(async (month) => getSummary(month), ['summary-v1'], { tags: [TAG] });

export const getMonths = unstable_cache(async () => {
  await connectDB();
  const group = [{ $group: { _id: '$month', total: { $sum: '$amount' } } }];
  const [deps, exps] = await Promise.all([Deposit.aggregate(group), Expense.aggregate(group)]);
  const map = {};
  for (const d of deps) (map[d._id] ||= { month: d._id, deposited: 0, spent: 0 }).deposited = d.total;
  for (const e of exps) (map[e._id] ||= { month: e._id, deposited: 0, spent: 0 }).spent = e.total;
  return Object.values(map).sort((a, b) => b.month.localeCompare(a.month));
}, ['months-v1'], { tags: [TAG] });
