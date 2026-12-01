import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { APP_NAME } from '@/config/app';
import { loadMyReport } from '@/lib/data/report';
import { getCurrentUser } from '@/lib/supabase/server';
import { PreviewView } from './PreviewView';

export const metadata: Metadata = { title: `무료 맛보기 · ${APP_NAME}` };

export default async function PreviewPage({ searchParams }: { searchParams: Promise<{ login?: string }> }) {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect('/start');

  const report = await loadMyReport(supabase, user.id, Boolean(user.is_anonymous));
  if (!report) redirect('/start');
  // 이미 남은 장을 연 계정이면 전체 리포트로 보낸다
  if (!report.isAnonymous && report.hasPaid) redirect('/report');

  const { login } = await searchParams;
  return <PreviewView report={report} loginResult={login === 'exists' || login === 'failed' ? login : null} />;
}
