import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import HomeView from '@/components/HomeView';

export default async function HomePage() {
  const session = (await cookies()).get('clearvest_session');
  if (!session) redirect('/landing/index.html');
  return <HomeView />;
}
