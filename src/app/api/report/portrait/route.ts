/**
 * 인연의 초상 한 장을 만든다 (연인 또는 벗).
 *
 * 남은 장을 연 사람(구글 로그인 + 결제 기록)만 부를 수 있다. 누구를 그릴지는 서버가 저장된 사주에서 정한다.
 * 화면에서는 종류(lover, friend)만 받는다. 한 번 만든 그림은 다시 만들지 않는다.
 */
import { NextResponse } from 'next/server';
import { createPortrait } from '@/lib/data/portrait';
import { hasPaid } from '@/lib/data/report';
import { ImageError } from '@/lib/image';
import { PORTRAIT_KINDS, type PortraitKind, type PreferredGender } from '@/lib/portrait/spec';
import type { SajuChart } from '@/lib/saju';
import { AdminNotConfiguredError, getCurrentUser } from '@/lib/supabase/server';

/** 그림 한 장에 수십 초가 걸릴 수 있다 */
export const maxDuration = 120;

export type PortraitResponse =
  | { ok: true; kind: PortraitKind; url: string }
  | { ok: false; message: string; retryable: boolean; reason?: string };

/** reason은 운영자가 원인을 찾기 위한 짧은 표시다 (예: "quota 429 insufficient_quota"). 사용자에게 보여 주지 않는다 */
const fail = (message: string, status: number, retryable: boolean, reason?: string) =>
  NextResponse.json<PortraitResponse>({ ok: false, message, retryable, ...(reason ? { reason } : {}) }, { status });

export async function POST(request: Request) {
  let body: { kind?: string };
  try {
    body = await request.json();
  } catch {
    return fail('요청을 읽지 못했어.', 400, false);
  }
  const kind = PORTRAIT_KINDS.find((k) => k === body.kind);
  if (!kind) return fail('없는 그림이야.', 400, false);

  const { supabase, user } = await getCurrentUser();
  if (!user) return fail('먼저 네 정보를 적어 줘.', 401, false);
  if (user.is_anonymous) return fail('이 그림은 로그인한 뒤에 볼 수 있어.', 403, false);
  if (!(await hasPaid(supabase, user.id))) return fail('이 그림은 아직 잠겨 있어.', 403, false);

  const [chart, report] = await Promise.all([
    supabase.from('saju_charts').select('chart').eq('user_id', user.id).maybeSingle(),
    supabase.from('reports').select('id, preferred_gender').eq('user_id', user.id).maybeSingle(),
  ]);
  if (!chart.data || !report.data) return fail('먼저 네 정보를 적어 줘.', 404, false);

  try {
    const outcome = await createPortrait({
      userId: user.id,
      reportId: report.data.id as string,
      chart: chart.data.chart as SajuChart,
      preferred: (report.data.preferred_gender as PreferredGender) ?? 'any',
      kind,
    });
    if (outcome.ok) return NextResponse.json<PortraitResponse>({ ok: true, kind, url: outcome.url });
    if (outcome.reason === 'in-progress') return fail('아직 그리는 중이야.', 409, true);
    return fail('그림을 걸지 못했어.', 500, true);
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) {
      console.error('[portrait] SUPABASE_SECRET_KEY가 없어 저장하지 못함');
      return fail('지금은 그림을 그릴 수 없어.', 503, false);
    }
    if (error instanceof ImageError) {
      console.error(`[portrait] ${kind} 생성 실패: ${error.code} (${error.upstream ?? '-'}) ${error.message}`);
      const reason = `${error.code} ${error.upstream ?? ''}`.trim();
      // 설정을 고치기 전에는 다시 눌러도 같은 결과라서 다시 시도 버튼을 보이지 않는다
      if (['not_configured', 'auth', 'quota', 'model'].includes(error.code)) return fail('지금은 그림을 그릴 수 없어.', 503, false, reason);
      if (error.code === 'rejected') return fail('이 그림은 그리지 못했어.', 422, false, reason);
      return fail('붓이 잘 안 나가네. 한 번 더 해 볼까.', 502, true, reason);
    }
    console.error('[portrait] 알 수 없는 오류', error);
    return fail('그림을 걸지 못했어.', 500, true);
  }
}
