'use server';

import { recordConsent } from '@/lib/data/consent';
import { refreshFriendships } from '@/lib/data/friends';
import { createReport } from '@/lib/data/report';
import { validateStartForm, type StartForm, type StartFormField } from '@/lib/start-form';
import { AdminNotConfiguredError, getCurrentUser } from '@/lib/supabase/server';

export type StartResult =
  | { ok: true }
  | { ok: false; field: StartFormField; message: string };

/**
 * 정보 입력 화면의 제출. 입력을 검증하고 사주를 계산해 계정에 저장한다.
 * 화면은 이 호출 전에 로그인 상태(익명 계정 포함)를 만들어 둔다.
 */
export async function submitStartForm(form: StartForm): Promise<StartResult> {
  const { supabase, user } = await getCurrentUser();
  if (!user) {
    return { ok: false, field: 'form', message: '잠깐 연결이 끊겼어. 한 번 더 눌러 줘.' };
  }

  const checked = validateStartForm(form);
  if (!checked.ok) return checked;

  try {
    const created = await createReport(supabase, user.id, checked);
    if (created.ok) {
      await recordConsent(user.id);
      // 로그인만 하고 먼저 이어 둔 사람이면, 이제 생긴 사주로 그 점수를 다시 잰다
      try {
        await refreshFriendships(user.id);
      } catch (error) {
        console.error('[start] 이어진 관계의 점수를 다시 재지 못함', error);
      }
      return { ok: true };
    }
    // 이미 사주가 있는 계정이면 새로 만들지 않고 있는 것을 보여 준다
    if (created.reason === 'exists') return { ok: true };
    return { ok: false, field: 'form', message: '저장하다가 막혔어. 잠시 뒤에 다시 해 줘.' };
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) {
      console.error('[start] SUPABASE_SECRET_KEY가 없어 저장하지 못함');
      return { ok: false, field: 'form', message: '지금은 저장할 수 없어. 잠시 뒤에 다시 와 줘.' };
    }
    throw error;
  }
}
