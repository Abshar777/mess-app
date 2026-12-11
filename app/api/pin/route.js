import { checkPin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Checks the mess PIN without changing anything, so the app can ask for it before showing a change.
export async function POST(req) {
  return checkPin(req) ? new Response(null, { status: 204 }) : Response.json({ error: 'Wrong PIN' }, { status: 401 });
}
