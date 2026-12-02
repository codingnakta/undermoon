'use server';

import { AdminNotConfiguredError, getAdminSupabase, getCurrentUser } from '@/lib/supabase/server';

export type DeleteAccountResult = { ok: true } | { ok: false; message: string };

/**
 * 계정 삭제(탈퇴). 로그인한 본인의 계정만 지운다.
 * 계정을 지우면 프로필, 생년월일시, 사주, 풀이, 초대와 친구 관계, 궁합 풀이가 함께 지워진다.
 * 결제 기록은 누구의 것인지만 지우고 남긴다 (거래 기록 보관). 저장된 초상 그림 파일도 지운다.
 */
export async function deleteAccountAction(confirmed: boolean): Promise<DeleteAccountResult> {
  if (confirmed !== true) return { ok: false, message: '삭제하려면 확인 칸을 눌러 주세요.' };
  const { supabase, user } = await getCurrentUser();
  if (!user) return { ok: false, message: '로그인한 계정이 없습니다.' };

  try {
    const admin = getAdminSupabase();
    // 비공개 저장소의 초상 그림 (계정을 지워도 파일은 따로 지워야 한다)
    const files = await admin.storage.from('portraits').list(user.id);
    if (files.data && files.data.length > 0) {
      const removed = await admin.storage.from('portraits').remove(files.data.map((file) => `${user.id}/${file.name}`));
      if (removed.error) {
        console.error(`[account] 초상 파일을 지우지 못함: ${removed.error.message}`);
        return { ok: false, message: '삭제하지 못했습니다. 잠시 뒤에 다시 시도해 주세요.' };
      }
    }
    const deleted = await admin.auth.admin.deleteUser(user.id);
    if (deleted.error) {
      console.error(`[account] 계정을 지우지 못함: ${deleted.error.message}`);
      return { ok: false, message: '삭제하지 못했습니다. 잠시 뒤에 다시 시도해 주세요.' };
    }
  } catch (error) {
    if (error instanceof AdminNotConfiguredError) return { ok: false, message: '지금은 삭제할 수 없습니다. 잠시 뒤에 다시 시도해 주세요.' };
    throw error;
  }

  // 이 브라우저의 로그인 상태도 지운다
  await supabase.auth.signOut().catch(() => {});
  return { ok: true };
}
