import Dashboard from '@/components/Dashboard';

export default async function Home({ searchParams }) {
  const { month } = await searchParams;
  return <Dashboard initialMonth={/^\d{4}-\d{2}$/.test(month || '') ? month : null} />;
}
