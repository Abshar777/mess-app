import { notFound } from 'next/navigation';
import Dashboard from '@/components/Dashboard';
import { getMembers, getMonth } from '@/lib/data';
import { MONTH_RE } from '@/lib/month';

// Each month page is built on first visit, then served from cache until something changes.
export const revalidate = false;
export const dynamicParams = true;
export async function generateStaticParams() { return []; }

export default async function MonthPage({ params }) {
  const { month } = await params;
  if (!MONTH_RE.test(month)) notFound();
  const [data, members] = await Promise.all([getMonth(month), getMembers()]);
  return <Dashboard month={month} data={data} people={members.filter((m) => m.active)} />;
}
