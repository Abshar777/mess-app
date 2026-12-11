import { getSummary } from '@/lib/summary';
import { errorResponse } from '@/lib/collections';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const month = new URL(req.url).searchParams.get('month');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month || '')) return Response.json({ error: 'month must be YYYY-MM' }, { status: 400 });
  try { return Response.json(await getSummary(month)); } catch (e) { return errorResponse(e); }
}
