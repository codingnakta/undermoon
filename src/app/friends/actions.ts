'use server';

import { RELATIONS, type Relation } from '@/lib/compat/one-liner';
import { connectFriend, createInvite, createPreview, type GuestBirth } from '@/lib/data/friends';
import { AdminNotConfiguredError, getCurrentUser } from '@/lib/supabase/server';

const UNAVAILABLE = '지금은 실을 다룰 수 없어. 잠시 뒤에 다시 와 줘.';

export type InviteActionResult = { ok: true; token: string; expiresAt: string } | { ok: false; message: string };

/** 초대 링크 만들기. 자기 사주가 있고 구글 로그인을 한 사람만 만들 수 있다 */
export async function createInviteAction(): Promise<InviteActionResult> {
  const { supabase, user } = await getCurrentUser();
  if (!user || user.is_anonymous) return { ok: false, message: '로그인한 뒤에 실을 보낼 수 있어.' };
  const { data } = await supabase.from('reports').select('id').eq('user_id', user.id).maybeSingle();
  if (!data) return { ok: false, message: '먼저 네 사주를 펼쳐 줘.' };
  try {
    return { ok: true, ...(await createInvite(user.id)) };
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) return { ok: false, message: UNAVAILABLE };
    console.error('[invite] 생성 실패', error);
    return { ok: false, message: '실을 꺼내다가 막혔어. 잠시 뒤에 다시 해 줘.' };
  }
}

export type SimpleActionResult = { ok: true } | { ok: false; message: string };

/** 초대받은 사람의 궁합 맛보기. 가입 없이(익명 계정으로) 부를 수 있다 */
export async function submitInvitePreviewAction(
  token: string, form: { relation: string; birth: GuestBirth | null; nickname?: string | null; consent?: boolean },
): Promise<SimpleActionResult> {
  const { user } = await getCurrentUser();
  if (!user) return { ok: false, message: '잠깐 연결이 끊겼어. 한 번 더 눌러 줘.' };
  const relation = RELATIONS.find((r) => r.key === form?.relation)?.key as Relation | undefined;
  if (!relation) return { ok: false, message: '어떤 사이인지 골라 줘.' };
  try {
    const result = await createPreview({
      token: String(token), guestId: user.id, relation, birth: form.birth ?? null,
      nickname: typeof form.nickname === 'string' ? form.nickname : null,
      consent: form.consent === true,
    });
    return result.ok ? { ok: true } : { ok: false, message: result.message };
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) return { ok: false, message: UNAVAILABLE };
    throw error;
  }
}

/** 붉은 실 잇기. 구글 로그인을 한 사람만 이을 수 있다 (자기 사주는 아직 펼치지 않았어도 된다) */
export async function connectFriendAction(token: string): Promise<SimpleActionResult> {
  const { user } = await getCurrentUser();
  if (!user || user.is_anonymous) return { ok: false, message: '로그인한 뒤에 실을 이을 수 있어.' };
  try {
    const result = await connectFriend({ token: String(token), userId: user.id });
    return result.ok ? { ok: true } : { ok: false, message: result.message };
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) return { ok: false, message: UNAVAILABLE };
    throw error;
  }
}
