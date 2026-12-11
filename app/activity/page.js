import { Suspense } from 'react';
import Activity from '@/components/Activity';
import { getMembers } from '@/lib/data';

// The shell is cached; the list itself is loaded and paged in the browser.
export const revalidate = false;

export default async function ActivityPage() {
  const members = await getMembers();
  return <Suspense><Activity members={members} /></Suspense>;
}
