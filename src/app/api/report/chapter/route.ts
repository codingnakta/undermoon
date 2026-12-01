/**
 * 챕터 한 장을 생성한다.
 *
 * 로그인한 사용자의 저장된 사주로 생성해 DB에 저장한다. 화면에서 사주 데이터를 받지 않는다.
 * 이미 저장된 챕터가 있으면 다시 생성하지 않고 그것을 돌려준다. 그래서 다시 열어도 같은 내용이다.
 *
 * - 0~1장: 정보를 입력한 사람이면 누구나 (익명 계정 포함)
 * - 2~9장: 구글 로그인 + 결제 기록이 있는 사람만
 */
import { NextResponse } from 'next/server';
import { hasPaid, loadChapter, loadChartForGeneration, markCompleteIfDone, saveChapter } from '@/lib/data/report';
import { getLlmProvider, LlmError } from '@/lib/llm';
import { chapterAccess } from '@/lib/report/access';
import { CHAPTERS } from '@/lib/report/chapters';
import { buildFacts } from '@/lib/report/facts';
import { generateChapter } from '@/lib/report/generate';
import type { ChapterContent } from '@/lib/report/schema';
import { AdminNotConfiguredError, getCurrentUser } from '@/lib/supabase/server';

/** 모델이 글을 쓰는 데 수십 초가 걸릴 수 있다 */
export const maxDuration = 120;

export type ChapterResponse =
  | { ok: true; chapterNo: number; content: ChapterContent }
  | { ok: false; message: string; retryable: boolean };

const fail = (message: string, status: number, retryable: boolean) =>
  NextResponse.json<ChapterResponse>({ ok: false, message, retryable }, { status });

export async function POST(request: Request) {
  let body: { chapterNo?: number };
  try {
    body = await request.json();
  } catch {
    return fail('요청을 읽지 못했어.', 400, false);
  }
  const chapterNo = Number(body.chapterNo);

  const { supabase, user } = await getCurrentUser();
  if (!user) return fail('먼저 네 정보를 적어 줘.', 401, false);

  const access = chapterAccess(chapterNo, {
    isAnonymous: Boolean(user.is_anonymous),
    hasPaid: await hasPaid(supabase, user.id),
  });
  if (access === 'unknown-chapter') return fail('없는 장이야.', 400, false);
  if (access === 'needs-login') return fail('여기서부터는 로그인한 뒤에 보여 줄 수 있어.', 403, false);
  if (access === 'needs-payment') return fail('이 장은 아직 잠겨 있어.', 403, false);

  const source = await loadChartForGeneration(supabase, user.id);
  if (!source) return fail('먼저 네 정보를 적어 줘.', 404, false);

  const saved = await loadChapter(supabase, source.reportId, chapterNo);
  if (saved) return NextResponse.json<ChapterResponse>({ ok: true, chapterNo, content: saved });

  const now = new Date();
  const facts = buildFacts(source.chart, {
    nickname: source.nickname,
    questions: source.questions,
    preferredGender: source.preferredGender,
    today: { year: now.getFullYear(), month: now.getMonth() + 1 },
  });

  try {
    const generated = await generateChapter(getLlmProvider(), facts, chapterNo);
    const content = await saveChapter(source.reportId, chapterNo, generated.content, generated.model);
    await markCompleteIfDone(source.reportId, CHAPTERS.length);
    return NextResponse.json<ChapterResponse>({ ok: true, chapterNo, content });
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) {
      console.error('[chapter] SUPABASE_SECRET_KEY가 없어 저장하지 못함');
      return fail('지금은 글을 쓸 수 없어. 잠시 뒤에 다시 와 줘.', 503, false);
    }
    if (error instanceof LlmError) {
      console.error(`[chapter] ${chapterNo}장 생성 실패: ${error.code} ${error.message}`);
      if (error.code === 'not_configured' || error.code === 'auth') {
        return fail('지금은 글을 쓸 수 없어. 잠시 뒤에 다시 와 줘.', 503, false);
      }
      return fail('글이 잘 안 써지네. 한 번 더 해 볼까.', 502, true);
    }
    throw error;
  }
}
