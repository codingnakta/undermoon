import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { APP_NAME } from '@/config/app';
import { loadCompatPage, type CompatPageData } from '@/lib/data/compat';
import { AdminNotConfiguredError, getCurrentUser } from '@/lib/supabase/server';
import { CompatView } from './CompatView';

export const metadata: Metadata = { title: `둘의 궁합 · ${APP_NAME}`, robots: { index: false, follow: false } };

export default async function CompatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect('/start');

  let data: CompatPageData | null = null;
  try {
    data = await loadCompatPage(supabase, { id: user.id, isAnonymous: Boolean(user.is_anonymous) }, id);
  } catch (error) {
    if (!(error instanceof AdminNotConfiguredError)) throw error;
  }
  // 당사자가 아니면 친구 관계 자체가 읽히지 않는다
  if (!data) notFound();

  return <CompatView data={data} />;
}
