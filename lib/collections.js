import { Member, Deposit, Expense } from './models';

export const collections = {
  members: { model: Member, fields: ['name', 'active', 'joinedMonth', 'leftMonth'], sort: { name: 1 } },
  deposits: { model: Deposit, fields: ['member', 'amount', 'month', 'date', 'note'], sort: { date: -1 } },
  expenses: { model: Expense, fields: ['item', 'amount', 'paidBy', 'month', 'date'], sort: { date: -1 } },
};

export function pick(body, fields) {
  const out = {};
  for (const f of fields) if (body?.[f] !== undefined) out[f] = body[f] === '' && f === 'paidBy' ? null : body[f];
  return out;
}

// Plain-English messages for the app, by field.
const REQUIRED = { name: 'Enter a name', item: 'Enter what was bought', member: 'Choose who paid', amount: 'Enter an amount', month: 'Choose a month' };
const BAD = { member: 'That person no longer exists', paidBy: 'That person no longer exists', amount: 'Enter a valid amount', date: 'Enter a valid date', month: 'Choose a valid month', joinedMonth: 'Choose a valid month', leftMonth: 'Choose a valid month' };
const friendly = (x) => (x.kind === 'required' ? REQUIRED[x.path] : null) || (x.name === 'CastError' ? BAD[x.path] : null)
  || (/^[A-Z]/.test(x.message) && !x.message.startsWith('Path') && !x.message.startsWith('Cast') ? x.message : BAD[x.path]) || 'Something in the form is not valid';

// Deposits and expenses must point at a person who exists.
export async function personMissing(collection, data) {
  const id = collection === 'deposits' ? data.member : collection === 'expenses' ? data.paidBy : null;
  if (!id) return false;
  if (!/^[a-f\d]{24}$/i.test(String(id))) return true;
  return !(await Member.exists({ _id: id }));
}

export function errorResponse(e) {
  if (e?.name === 'ValidationError') {
    const msgs = [...new Set(Object.values(e.errors).map(friendly))];
    return Response.json({ error: msgs.join('. ') }, { status: 400 });
  }
  if (e?.name === 'CastError') {
    if (e.path === '_id') return Response.json({ error: 'Not found' }, { status: 404 });
    return Response.json({ error: friendly(e) }, { status: 400 });
  }
  if (e instanceof SyntaxError) return Response.json({ error: 'The request was not valid' }, { status: 400 });
  console.error(e);
  return Response.json({ error: 'Server error. Check the database connection.' }, { status: 500 });
}
