import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';

// Signed-out visitors never get here: next.config.mjs rewrites "/" to the static landing page when there is no
// session cookie. A stale cookie lands here and is sent to the landing page; a live session goes to the app.
export default async function HomePage() {
  const session = await getSession();
  redirect(session ? '/dashboard' : '/landing/index.html');
}
