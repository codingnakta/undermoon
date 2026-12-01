/**
 * 무료 맛보기(0~1장) 생성. 가입 없이 호출된다.
 *
 * 생년월일시를 다시 검증하고 서버에서 사주를 계산한 뒤, 그 결과로 챕터 한 장을 생성한다.
 * 화면이 챕터마다 따로 호출하므로 진행 상태를 챕터 단위로 보여 줄 수 있다.
 *
 * TODO(4단계): 익명 계정과 DB가 생기면 계정당 한 번만 생성하고 결과를 저장한다.
 */
import { NextResponse } from 'next/server';
import { submitStartForm, type StartForm } from '@/app/actions';
import { getLlmProvider, LlmError } from '@/lib/llm';
import { FREE_CHAPTER_NOS } from '@/lib/report/chapters';
import { buildFacts } from '@/lib/report/facts';
import { generateChapter } from '@/lib/report/generate';
import type { ChapterContent } from '@/lib/report/schema';
import { calculateSaju } from '@/lib/saju';

/** 모델이 글을 쓰는 데 수십 초가 걸릴 수 있다 */
export const maxDuration = 120;

export type PreviewChapterResponse =
  | { ok: true; chapterNo: number; content: ChapterContent }
  | { ok: false; message: string; retryable: boolean };

const fail = (message: string, status: number, retryable: boolean) =>
  NextResponse.json<PreviewChapterResponse>({ ok: false, message, retryable }, { status });

export async function POST(request: Request) {
  let body: { form?: StartForm; chapterNo?: number };
  try {
    body = await request.json();
  } catch {
    return fail('요청을 읽지 못했어.', 400, false);
  }

  const chapterNo = Number(body.chapterNo);
  if (!FREE_CHAPTER_NOS.includes(chapterNo)) {
    return fail('여기서는 프롤로그와 「나라는 사람」까지만 보여 줄 수 있어.', 403, false);
  }
  if (!body.form) return fail('입력한 정보가 없어. 처음부터 다시 적어 줘.', 400, false);

  // 화면에서 넘어온 값을 믿지 않고 다시 검증한다
  const checked = await submitStartForm(body.form);
  if (!checked.ok) return fail(checked.message, 400, false);

  const chart = calculateSaju(body.form.birth);
  const now = new Date();
  const facts = buildFacts(chart, {
    nickname: checked.nickname,
    questions: checked.questions,
    today: { year: now.getFullYear(), month: now.getMonth() + 1 },
  });

  try {
    const generated = await generateChapter(getLlmProvider(), facts, chapterNo);
    return NextResponse.json<PreviewChapterResponse>({ ok: true, chapterNo, content: generated.content });
  } catch (error) {
    if (error instanceof LlmError) {
      console.error(`[preview] ${chapterNo}장 생성 실패: ${error.code} ${error.message}`);
      if (error.code === 'not_configured' || error.code === 'auth') {
        return fail('지금은 글을 쓸 수 없어. 잠시 뒤에 다시 와 줘.', 503, false);
      }
      return fail('글이 잘 안 써지네. 한 번 더 해 볼까.', 502, true);
    }
    throw error;
  }
}
