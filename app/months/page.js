import Months from '@/components/Months';
import { getMonths } from '@/lib/data';

export const revalidate = false;

export default async function MonthsPage() {
  return <Months list={await getMonths()} />;
}
