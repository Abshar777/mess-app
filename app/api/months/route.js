import { connectDB } from '@/lib/db';
import { Deposit, Expense } from '@/lib/models';
import { errorResponse } from '@/lib/collections';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await connectDB();
    const group = [{ $group: { _id: '$month', total: { $sum: '$amount' } } }];
    const [deps, exps] = await Promise.all([Deposit.aggregate(group), Expense.aggregate(group)]);
    const map = {};
    for (const d of deps) (map[d._id] ||= { month: d._id, deposited: 0, spent: 0 }).deposited = d.total;
    for (const e of exps) (map[e._id] ||= { month: e._id, deposited: 0, spent: 0 }).spent = e.total;
    return Response.json(Object.values(map).sort((a, b) => b.month.localeCompare(a.month)));
  } catch (e) { return errorResponse(e); }
}
