import Dashboard from '@/components/Dashboard';
import { getMembers, getMonth } from '@/lib/data';
import { currentMonth } from '@/lib/month';

// Served from cache; rebuilt hourly so a new month shows up on its own, and right away after any change.
export const revalidate = 3600;

export default async function Home() {
  const month = currentMonth();
  const [data, members] = await Promise.all([getMonth(month), getMembers()]);
  return <Dashboard month={month} data={data} people={members.filter((m) => m.active)} />;
}
