/**
 * 사용자의 사주와 리포트를 읽고 쓰는 곳.
 *
 * 읽기는 요청한 사용자의 권한(RLS 적용)으로, 사용자가 직접 쓰면 안 되는 테이블의
 * 쓰기는 서버 전용 클라이언트로 한다.
 */
import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import { toChartView, type ChartView } from '@/lib/chart-view';
import { FREE_CHAPTER_NOS } from '@/lib/report/chapters';
import type { ChapterContent } from '@/lib/report/schema';
import type { BirthInput, SajuChart } from '@/lib/saju';
import { getAdminSupabase } from '@/lib/supabase/server';

export interface MyReport {
  reportId: string;
  nickname: string;
  questions: string[];
  chart: ChartView;
  /** 지금 이 사용자가 읽을 수 있는 챕터 (무료 + 결제했으면 유료) */
  chapters: Record<number, ChapterContent>;
  isAnonymous: boolean;
}

/** 로그인한 사용자의 리포트. 아직 정보를 입력하지 않았으면 null */
export async function loadMyReport(supabase: SupabaseClient, userId: string, isAnonymous: boolean): Promise<MyReport | null> {
  const [profile, chart, report] = await Promise.all([
    supabase.from('profiles').select('nickname').eq('id', userId).maybeSingle(),
    supabase.from('saju_charts').select('chart').eq('user_id', userId).maybeSingle(),
    supabase.from('reports').select('id, questions').eq('user_id', userId).maybeSingle(),
  ]);
  if (!profile.data || !chart.data || !report.data) return null;

  const chapters = await supabase
    .from('report_chapters')
    .select('chapter_no, content')
    .eq('report_id', report.data.id)
    .order('chapter_no');

  return {
    reportId: report.data.id as string,
    nickname: profile.data.nickname as string,
    questions: (report.data.questions as string[]) ?? [],
    chart: toChartView(chart.data.chart as SajuChart),
    chapters: Object.fromEntries((chapters.data ?? []).map((c) => [c.chapter_no as number, c.content as ChapterContent])),
    isAnonymous,
  };
}

export type CreateReportResult = { ok: true } | { ok: false; reason: 'exists' | 'failed' };

/**
 * 처음 정보를 입력했을 때: 프로필, 생년월일시, 계산된 사주, 빈 리포트를 만든다.
 * 한 계정에는 사주가 하나다. 이미 있으면 만들지 않는다.
 */
export async function createReport(
  supabase: SupabaseClient, userId: string,
  input: { nickname: string; questions: string[]; birth: BirthInput; chart: SajuChart },
): Promise<CreateReportResult> {
  const { birth, chart } = input;

  // 생년월일시는 본인 권한으로 넣는다. 기본 키가 user_id라 두 번째부터는 실패한다.
  const birthInsert = await supabase.from('birth_info').insert({
    user_id: userId,
    calendar: birth.calendar,
    year: birth.year, month: birth.month, day: birth.day,
    is_leap_month: Boolean(birth.isLeapMonth),
    hour: birth.hour ?? null,
    minute: birth.hour === null || birth.hour === undefined ? null : birth.minute ?? 0,
    gender: birth.gender,
  });
  if (birthInsert.error) {
    return { ok: false, reason: birthInsert.error.code === '23505' ? 'exists' : 'failed' };
  }

  const profile = await supabase.from('profiles').upsert({ id: userId, nickname: input.nickname });
  if (profile.error) return { ok: false, reason: 'failed' };

  const admin = getAdminSupabase();
  const chartInsert = await admin.from('saju_charts').upsert({
    user_id: userId, chart, day_master: chart.dayMaster.key, engine_version: chart.engineVersion,
  });
  if (chartInsert.error) return { ok: false, reason: 'failed' };

  const reportInsert = await admin.from('reports').upsert(
    { user_id: userId, questions: input.questions, status: 'preview' },
    { onConflict: 'user_id' },
  );
  if (reportInsert.error) return { ok: false, reason: 'failed' };

  return { ok: true };
}

/** 챕터 생성에 필요한 원본 (계산 결과 전체). 본인 권한으로 읽는다 */
export async function loadChartForGeneration(supabase: SupabaseClient, userId: string) {
  const [profile, chart, report] = await Promise.all([
    supabase.from('profiles').select('nickname').eq('id', userId).maybeSingle(),
    supabase.from('saju_charts').select('chart').eq('user_id', userId).maybeSingle(),
    supabase.from('reports').select('id, questions').eq('user_id', userId).maybeSingle(),
  ]);
  if (!profile.data || !chart.data || !report.data) return null;
  return {
    reportId: report.data.id as string,
    nickname: profile.data.nickname as string,
    questions: (report.data.questions as string[]) ?? [],
    chart: chart.data.chart as SajuChart,
  };
}

/** 이미 저장된 챕터가 있으면 돌려준다 (다시 생성하지 않기 위해) */
export async function loadChapter(supabase: SupabaseClient, reportId: string, chapterNo: number): Promise<ChapterContent | null> {
  const { data } = await supabase
    .from('report_chapters')
    .select('content')
    .eq('report_id', reportId)
    .eq('chapter_no', chapterNo)
    .maybeSingle();
  return (data?.content as ChapterContent | undefined) ?? null;
}

/**
 * 생성한 챕터를 저장한다. 같은 챕터가 이미 있으면 덮어쓰지 않고 먼저 저장된 것을 돌려준다
 * (동시에 두 번 요청이 들어와도 내용이 바뀌지 않도록).
 */
export async function saveChapter(
  reportId: string, chapterNo: number, content: ChapterContent, model: string,
): Promise<ChapterContent> {
  const admin = getAdminSupabase();
  await admin.from('report_chapters').upsert(
    { report_id: reportId, chapter_no: chapterNo, content, is_free: FREE_CHAPTER_NOS.includes(chapterNo), model },
    { onConflict: 'report_id,chapter_no', ignoreDuplicates: true },
  );
  const { data, error } = await admin
    .from('report_chapters')
    .select('content')
    .eq('report_id', reportId)
    .eq('chapter_no', chapterNo)
    .single();
  if (error) throw new Error(`챕터 저장 실패: ${error.message}`);
  return data.content as ChapterContent;
}
