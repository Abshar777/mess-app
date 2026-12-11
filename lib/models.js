import mongoose, { Schema } from 'mongoose';
import { currentMonth } from './month';

const month = { type: String, required: true, match: [/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be YYYY-MM'], index: true };
const amount = { type: Number, required: true, min: [0.01, 'Amount must be more than 0'] };

const MemberSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    active: { type: Boolean, default: true },
    // First month this person is part of the split, and the month they stopped (not counted from then on).
    joinedMonth: { type: String, default: () => currentMonth(), match: [/^\d{4}-(0[1-9]|1[0-2])$/, 'Joined month must be YYYY-MM'] },
    leftMonth: { type: String, default: null, match: [/^\d{4}-(0[1-9]|1[0-2])$/, 'Left month must be YYYY-MM'] },
  },
  { timestamps: true }
);

const DepositSchema = new Schema(
  {
    member: { type: Schema.Types.ObjectId, ref: 'Member', required: true },
    amount,
    month,
    date: { type: Date, default: Date.now },
    note: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true }
);

const ExpenseSchema = new Schema(
  {
    item: { type: String, required: true, trim: true, maxlength: 100 },
    amount,
    paidBy: { type: Schema.Types.ObjectId, ref: 'Member' },
    month,
    date: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Newest-first lists and date-range filters on the Activity page.
DepositSchema.index({ date: -1, _id: -1 });
DepositSchema.index({ member: 1, date: -1 });
ExpenseSchema.index({ date: -1, _id: -1 });
ExpenseSchema.index({ paidBy: 1, date: -1 });

export const Member = mongoose.models.Member || mongoose.model('Member', MemberSchema);
export const Deposit = mongoose.models.Deposit || mongoose.model('Deposit', DepositSchema);
export const Expense = mongoose.models.Expense || mongoose.model('Expense', ExpenseSchema);
