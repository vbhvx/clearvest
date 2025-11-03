import { redirect } from 'next/navigation';
import { getCurrentUser, currentPath } from '@/lib/auth/guard';
import { PlainHeader } from '@/components/PlainHeader';

export const dynamic = 'force-dynamic';

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(await currentPath())}`);
  if (user.onboardedAt || user.isDemo) redirect('/dashboard');
  return (
    <>
      <PlainHeader signOut />
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6">{children}</main>
    </>
  );
}
