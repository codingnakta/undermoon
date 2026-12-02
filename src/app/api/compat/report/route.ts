/**
 * 궁합 풀이(2~4섹션)를 생성한다.
 *
 * 두 사람이 모두 결제했고 친구로 이어져 있을 때만 쓴다. 조건은 서버가 저장된 기록으로 확인한다.
 * 이미 쓴 풀이가 있으면 다시 쓰지 않고 그것을 돌려준다. 그래서 둘이 언제 열어도 같은 내용이다.
 */
import { NextResponse } from 'next/server';
import type { CompatReportContent } from '@/lib/compat/schema';
import { createCompatReport } from '@/lib/data/compat';
import { LlmError } from '@/lib/llm';
import { AdminNotConfiguredError, getCurrentUser } from '@/lib/supabase/server';

/** 모델이 글을 쓰는 데 수십 초가 걸릴 수 있다 */
export const maxDuration = 180;

export type CompatReportResponse =
  | { ok: true; content: CompatReportContent }
  | { ok: false; message: string; retryable: boolean; inProgress?: boolean };

const fail = (message: string, status: number, retryable: boolean, inProgress = false) =>
  NextResponse.json<CompatReportResponse>({ ok: false, message, retryable, inProgress }, { status });

export async function POST(request: Request) {
  let body: { friendshipId?: string };
  try {
    body = await request.json();
  } catch {
    return fail('요청을 읽지 못했어.', 400, false);
  }

  const { user } = await getCurrentUser();
  if (!user) return fail('먼저 로그인해 줘.', 401, false);

  try {
    const outcome = await createCompatReport(
      { id: user.id, isAnonymous: Boolean(user.is_anonymous) }, String(body.friendshipId ?? ''),
    );
    if (outcome.ok) return NextResponse.json<CompatReportResponse>({ ok: true, content: outcome.content });
    if (outcome.reason === 'not-found') return fail('이어진 실을 찾지 못했어.', 404, false);
    if (outcome.reason === 'locked') return fail('둘 다 자기 풀이를 열어야 볼 수 있어.', 403, false);
    if (outcome.reason === 'in-progress') return fail('지금 쓰는 중이야. 조금만 기다려 줘.', 409, true, true);
    return fail('글이 잘 안 써지네. 한 번 더 해 볼까.', 502, true);
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) {
      console.error('[compat] SUPABASE_SECRET_KEY가 없어 읽고 쓰지 못함');
      return fail('지금은 글을 쓸 수 없어. 잠시 뒤에 다시 와 줘.', 503, false);
    }
    if (error instanceof LlmError) {
      console.error(`[compat] 궁합 풀이 생성 실패: ${error.code} ${error.message}`);
      if (error.code === 'not_configured' || error.code === 'auth') {
        return fail('지금은 글을 쓸 수 없어. 잠시 뒤에 다시 와 줘.', 503, false);
      }
      return fail('글이 잘 안 써지네. 한 번 더 해 볼까.', 502, true);
    }
    console.error('[compat] 궁합 풀이 생성 실패', error);
    return fail('글이 잘 안 써지네. 한 번 더 해 볼까.', 502, true);
  }
}
