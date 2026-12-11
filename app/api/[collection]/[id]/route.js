import { connectDB } from '@/lib/db';
import { checkPin } from '@/lib/auth';
import { refreshAll } from '@/lib/revalidate';
import { Deposit, Expense } from '@/lib/models';
import { collections, pick, errorResponse, personMissing } from '@/lib/collections';

export const dynamic = 'force-dynamic';

export async function PATCH(req, { params }) {
  const { collection, id } = await params;
  const c = collections[collection];
  if (!c) return Response.json({ error: 'Not found' }, { status: 404 });
  if (!checkPin(req)) return Response.json({ error: 'Wrong PIN' }, { status: 401 });
  try {
    await connectDB();
    const data = pick(await req.json(), c.fields);
    if (await personMissing(collection, data)) return Response.json({ error: 'That person no longer exists' }, { status: 400 });
    const doc = await c.model.findByIdAndUpdate(id, data, { new: true, runValidators: true });
    if (!doc) return Response.json({ error: 'Not found' }, { status: 404 });
    refreshAll();
    return Response.json(doc);
  } catch (e) { return errorResponse(e); }
}

export async function DELETE(req, { params }) {
  const { collection, id } = await params;
  const c = collections[collection];
  if (!c) return Response.json({ error: 'Not found' }, { status: 404 });
  if (!checkPin(req)) return Response.json({ error: 'Wrong PIN' }, { status: 401 });
  try {
    await connectDB();
    if (collection === 'members') {
      const used = (await Deposit.exists({ member: id })) || (await Expense.exists({ paidBy: id }));
      if (used) return Response.json({ error: 'This person has deposits or expenses. Mark them away instead.' }, { status: 409 });
    }
    const doc = await c.model.findByIdAndDelete(id);
    if (!doc) return Response.json({ error: 'Not found' }, { status: 404 });
    // Someone added money for this person while it was being deleted: put the person back.
    if (collection === 'members' && ((await Deposit.exists({ member: id })) || (await Expense.exists({ paidBy: id })))) {
      await c.model.create(doc.toObject());
      return Response.json({ error: 'This person has deposits or expenses. Mark them away instead.' }, { status: 409 });
    }
    refreshAll();
    return Response.json({ ok: true });
  } catch (e) { return errorResponse(e); }
}
