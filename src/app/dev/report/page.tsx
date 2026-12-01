/**
 * 전체 리포트 화면을 견본 글로 띄워 보는 개발용 페이지.
 * ENABLE_DEV_PAGES=1일 때만 열린다. 배포 환경에서는 404다.
 */
import { notFound } from 'next/navigation';
import { ReportView } from '@/app/report/ReportView';
import { toChartDetailView, toChartView } from '@/lib/chart-view';
import type { MyReport } from '@/lib/data/report';
import { describePortrait, pickPortraits, PORTRAIT_TITLE } from '@/lib/portrait/spec';
import { calculateSaju } from '@/lib/saju';
import { SAMPLE_CHAPTERS, SAMPLE_QUESTIONS } from './sample';

export const dynamic = 'force-dynamic';

export default async function DevReportPage({ searchParams }: { searchParams: Promise<{ upto?: string; hour?: string }> }) {
  if (process.env.ENABLE_DEV_PAGES !== '1') notFound();

  const { upto, hour } = await searchParams;
  const chart = calculateSaju({
    year: 1997, month: 9, day: 21,
    hour: hour === 'unknown' ? null : 7, minute: 40,
    calendar: 'solar', gender: 'female',
  });
  // ?upto=3 이면 0~3장만 채워서 "쓰는 중" 모습을 본다
  const last = upto === undefined ? 9 : Number(upto);
  const chapters = Object.fromEntries(Object.entries(SAMPLE_CHAPTERS).filter(([no]) => Number(no) <= last));

  const specs = pickPortraits(chart, 'male');

  const report: MyReport = {
    reportId: 'sample',
    nickname: '지안',
    questions: SAMPLE_QUESTIONS,
    chart: toChartView(chart),
    detail: toChartDetailView(chart, { year: 2026, month: 12 }),
    chapters,
    isAnonymous: false,
    hasPaid: true,
    portraits: {
      lover: { kind: 'lover', title: PORTRAIT_TITLE.lover, nature: describePortrait(specs.lover).nature, url: null },
      friend: { kind: 'friend', title: PORTRAIT_TITLE.friend, nature: describePortrait(specs.friend).nature, url: null },
    },
  };
  return <ReportView report={report} generate={false} />;
}
