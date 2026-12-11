import { revalidatePath, revalidateTag } from 'next/cache';
import { TAG } from './data';

// Called after every successful write so cached pages show the change.
export function refreshAll() {
  revalidateTag(TAG);
  revalidatePath('/', 'layout');
}
