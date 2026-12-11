import { connectDB } from '@/lib/db';
import { checkPin } from '@/lib/auth';
import { refreshAll } from '@/lib/revalidate';
import { collections, pick, errorResponse, personMissing } from '@/lib/collections';

export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  const c = collections[(await params).collection];
  if (!c) return Response.json({ error: 'Not found' }, { status: 404 });
  try {
    await connectDB();
    const month = new URL(req.url).searchParams.get('month');
    const filter = month && c.fields.includes('month') ? { month } : {};
    return Response.json(await c.model.find(filter).sort(c.sort).lean());
  } catch (e) { return errorResponse(e); }
}


export async function POST(req, { params }) {
  const { collection } = await params;
  const c = collections[collection];
  if (!c) return Response.json({ error: 'Not found' }, { status: 404 });
  if (!checkPin(req)) return Response.json({ error: 'Wrong PIN' }, { status: 401 });
  try {
    await connectDB();
    const data = pick(await req.json(), c.fields);
    const gone = { error: 'That person no longer exists' };
    if (await personMissing(collection, data)) return Response.json(gone, { status: 400 });
    const doc = await c.model.create(data);
    // If the person was deleted while this was saving, undo it so no money is left without an owner.
    if (await personMissing(collection, data)) { await c.model.deleteOne({ _id: doc._id }); return Response.json(gone, { status: 400 }); }
    refreshAll();
    return Response.json(doc, { status: 201 });
  } catch (e) { return errorResponse(e); }
}
