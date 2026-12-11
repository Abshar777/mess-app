import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { Member, Deposit, Expense } from '@/lib/models';
import { errorResponse } from '@/lib/collections';

export const dynamic = 'force-dynamic';

const PAGE = 30;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (v) => (DAY.test(v || '') && !isNaN(Date.parse(v + 'T00:00:00.000Z')) ? new Date(v + 'T00:00:00.000Z') : null);
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isId = (s) => /^[a-f\d]{24}$/i.test(s || '');
const round = (n) => Math.round(n * 100) / 100;

// All deposits and expenses, newest first, with search, filters and cursor paging.
// GET /api/entries?q=&type=all|in|out&person=<id>|fund&from=YYYY-MM-DD&to=YYYY-MM-DD&cursor=<iso>_<id>
export async function GET(req) {
  try {
    await connectDB();
    const p = new URL(req.url).searchParams;
    const q = (p.get('q') || '').trim().slice(0, 60);
    const type = ['in', 'out'].includes(p.get('type')) ? p.get('type') : 'all';
    const person = p.get('person') || '';
    const from = day(p.get('from'));
    const toDay = day(p.get('to'));
    const to = toDay ? new Date(toDay.getTime() + 86400000) : null; // inclusive of the last day
    const [cDate, cId] = (p.get('cursor') || '').split('_');
    const cursor = cDate && isId(cId) && !isNaN(Date.parse(cDate)) ? { date: new Date(cDate), id: new mongoose.Types.ObjectId(cId) } : null;

    const members = await Member.find({}, { name: 1 }).lean();
    const names = Object.fromEntries(members.map((m) => [String(m._id), m.name]));
    const rx = q ? new RegExp(escape(q), 'i') : null;
    const nameHits = rx ? members.filter((m) => rx.test(m.name)).map((m) => m._id) : [];

    // Filters shared by the list and the totals.
    const range = from || to ? { date: { ...(from && { $gte: from }), ...(to && { $lt: to }) } } : {};
    // Built without the type filter first, so each tab can show its own count.
    const dep = person === 'fund' ? null : { ...range };
    const exp = { ...range };
    if (person && person !== 'fund') {
      if (!isId(person)) return Response.json({ items: [], next: null, totals: { count: 0, in: 0, out: 0 } });
      if (dep) dep.member = new mongoose.Types.ObjectId(person);
      if (exp) exp.paidBy = new mongoose.Types.ObjectId(person);
    }
    if (person === 'fund' && exp) exp.paidBy = null;
    if (rx) {
      if (dep) dep.$or = [{ note: rx }, { member: { $in: nameHits } }];
      if (exp) exp.$or = [{ item: rx }, ...(exp.paidBy === undefined ? [{ paidBy: { $in: nameHits } }] : [])];
    }

    // Page: items older than the cursor (date, then id as a tie-break).
    const after = cursor ? { $or: [{ date: { $lt: cursor.date } }, { date: cursor.date, _id: { $lt: cursor.id } }] } : {};
    const page = (model, f) => (f ? model.find({ $and: [f, after] }).sort({ date: -1, _id: -1 }).limit(PAGE + 1).lean() : []);
    const sum = (model, f) => (f ? model.aggregate([{ $match: f }, { $group: { _id: null, n: { $sum: 1 }, t: { $sum: '$amount' } } }]) : []);
    const showDep = type === 'out' ? null : dep, showExp = type === 'in' ? null : exp;
    const [deps, exps, dt, et] = await Promise.all([
      page(Deposit, showDep), page(Expense, showExp),
      cursor ? null : sum(Deposit, dep), cursor ? null : sum(Expense, exp),
    ]);

    const merged = [
      ...deps.map((d) => ({ kind: 'in', id: String(d._id), amount: d.amount, date: d.date, month: d.month,
        title: names[d.member] || 'Removed member', who: d.note || 'Deposit', memberId: String(d.member) })),
      ...exps.map((e) => ({ kind: 'out', id: String(e._id), amount: e.amount, date: e.date, month: e.month,
        title: e.item, who: e.paidBy ? `Paid by ${names[e.paidBy] || 'Removed member'}` : 'From mess fund' })),
    ].sort((a, b) => new Date(b.date) - new Date(a.date) || (b.id > a.id ? 1 : -1));

    const items = merged.slice(0, PAGE);
    const more = merged.length > PAGE;
    const last = items[items.length - 1];
    const next = more && last ? `${new Date(last.date).toISOString()}_${last.id}` : null;
    // First page only: totals for the chosen type.
    const nIn = dt?.[0]?.n || 0, nOut = et?.[0]?.n || 0;
    const tIn = showDep ? round(dt?.[0]?.t || 0) : 0, tOut = showExp ? round(et?.[0]?.t || 0) : 0;
    const totals = cursor ? undefined : { count: (showDep ? nIn : 0) + (showExp ? nOut : 0), in: tIn, out: tOut };
    return Response.json({ items, next, totals });
  } catch (e) { return errorResponse(e); }
}
