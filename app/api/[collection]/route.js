import { connectDB } from '@/lib/db';
import { checkPin } from '@/lib/auth';
import { refreshAll } from '@/lib/revalidate';
import { collections, pick, errorResponse } from '@/lib/collections';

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
  const c = collections[(await params).collection];
  if (!c) return Response.json({ error: 'Not found' }, { status: 404 });
  if (!checkPin(req)) return Response.json({ error: 'Wrong PIN' }, { status: 401 });
  try {
    await connectDB();
    const doc = await c.model.create(pick(await req.json(), c.fields));
    refreshAll();
    return Response.json(doc, { status: 201 });
  } catch (e) { return errorResponse(e); }
}
