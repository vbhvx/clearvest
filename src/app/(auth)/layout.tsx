import { redirect } from 'next/navigation';
import { getCurrentUser, homeFor } from '@/lib/auth/guard';
import { PlainHeader } from '@/components/PlainHeader';
import { Footer } from '@/components/Footer';

export const dynamic = 'force-dynamic';

/** Rule: a signed-in user who opens login, signup or password pages is sent on to the app. */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user));
  return (
    <>
      <PlainHeader />
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">{children}</main>
      <Footer />
    </>
  );
}
