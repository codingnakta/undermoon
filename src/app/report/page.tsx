import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { APP_NAME } from '@/config/app';
import { loadMyReport } from '@/lib/data/report';
import { getCurrentUser } from '@/lib/supabase/server';
import { ReportView } from './ReportView';

export const metadata: Metadata = { title: `내 사주 리포트 · ${APP_NAME}` };

export default async function ReportPage() {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect('/start');

  const report = await loadMyReport(supabase, user.id, Boolean(user.is_anonymous));
  if (!report) redirect('/start');
  // 전체 리포트는 가입(구글 로그인)과 결제 기록이 있어야 열린다
  if (report.isAnonymous || !report.hasPaid) redirect('/report/preview');

  return <ReportView report={report} />;
}
