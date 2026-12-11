import Members from '@/components/Members';
import { getMembers } from '@/lib/data';

export const revalidate = false;

export default async function MembersPage() {
  return <Members list={await getMembers()} />;
}
