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

export function errorResponse(e) {
  if (e?.name === 'ValidationError' || e?.name === 'CastError') {
    const msg = e.errors ? Object.values(e.errors).map((x) => x.message).join(', ') : 'Invalid value';
    return Response.json({ error: msg }, { status: 400 });
  }
  console.error(e);
  return Response.json({ error: 'Server error. Check the database connection.' }, { status: 500 });
}
