import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { getCurrentUser, currentPath } from '@/lib/auth/guard';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { VerifyBanner } from '@/components/VerifyBanner';

export const dynamic = 'force-dynamic';

/**
 * Gate for every signed-in page: logged out goes to login (and comes back), and unfinished onboarding
 * sends every page to /onboarding. The demo workspace is pre-populated and skips onboarding.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(await currentPath())}`);
  if (!user.onboardedAt && !user.isDemo) redirect('/onboarding');
  const unread = await db.notification.count({ where: { userId: user.id, readAt: null } });
  return (
    <>
      <Navbar user={{ name: user.profile?.fullName || user.email, email: user.email, currency: user.profile?.preferredCurrency || 'INR', unread }} />
      {!user.emailVerifiedAt && <VerifyBanner />}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">{children}</main>
      <Footer />
    </>
  );
}
