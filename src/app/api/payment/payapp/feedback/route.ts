/**
 * PayApp의 결제 통보(웹훅, feedbackurl). PayApp 서버가 부르는 주소이고 사용자는 이 주소를 보지 않는다.
 *
 * - 결제가 끝났다고 기록하는 곳은 여기 하나뿐이다.
 * - 가맹점 정보(userid, linkkey, linkval, hash)와 금액, 결제요청번호가 우리 기록과 맞을 때만 반영한다.
 * - 같은 통보가 여러 번 와도 결과가 같다.
 * - 처리했으면 본문 "SUCCESS"로 답한다. 다른 답이면 PayApp이 다시 보낸다. 다른 주소로 넘기지 않는다.
 */
import { applyFeedback } from '@/lib/data/payment';
import { AdminNotConfiguredError } from '@/lib/supabase/server';

export const maxDuration = 30;

const text = (body: string, status: number) =>
  new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  let form: Record<string, string> = {};
  try {
    // application/x-www-form-urlencoded
    const fields = new URLSearchParams(await request.text());
    form = Object.fromEntries(fields.entries());
  } catch {
    return text('FAIL', 400);
  }

  try {
    const result = await applyFeedback(form);
    return text(result.body, result.status);
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) {
      console.error('[payment] SUPABASE_SECRET_KEY가 없어 결제 통보를 반영하지 못함');
      return text('FAIL', 503);
    }
    console.error('[payment] 결제 통보 처리 중 오류', error);
    return text('FAIL', 500);
  }
}
