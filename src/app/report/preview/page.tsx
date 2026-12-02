import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { APP_NAME, REPORT_LIST_PRICE, REPORT_PRICE } from '@/config/app';
import { listPendingInvites, type PersonCard } from '@/lib/data/friends';
import { paymentReady } from '@/lib/data/payment';
import { loadMyReport } from '@/lib/data/report';
import { AdminNotConfiguredError, getCurrentUser } from '@/lib/supabase/server';
import { PreviewView } from './PreviewView';

export const metadata: Metadata = { title: `무료 맛보기 · ${APP_NAME}` };

export default async function PreviewPage({ searchParams }: { searchParams: Promise<{ login?: string; paid?: string }> }) {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect('/start');

  const report = await loadMyReport(supabase, user.id, Boolean(user.is_anonymous));
  if (!report) redirect('/start');
  // 이미 남은 장을 연 계정이면 전체 리포트로 보낸다
  if (!report.isAnonymous && report.hasPaid) redirect('/report');

  // 초대 링크로 들어와 맛보기를 본 사람이면, 그 실로 돌아가는 길을 보여 준다
  let pendingInvites: Array<{ token: string; sender: PersonCard }> = [];
  try {
    pendingInvites = await listPendingInvites(supabase, user.id);
  } catch (error) {
    if (!(error instanceof AdminNotConfiguredError)) throw error;
  }

  const { login, paid } = await searchParams;
  return (
    <PreviewView
      report={report}
      loginResult={login === 'exists' || login === 'failed' ? login : null}
      pendingInvites={pendingInvites}
      payment={{ price: REPORT_PRICE, listPrice: REPORT_LIST_PRICE, ready: paymentReady() }}
      paidReturn={paid === 'check'}
    />
  );
}
