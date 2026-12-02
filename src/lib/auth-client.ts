'use client';

import { getBrowserSupabase } from '@/lib/supabase/browser';

/** 로그인을 마친 뒤 돌아갈 곳을 적어 두는 쿠키. 콜백(/auth/callback)이 읽고 지운다 */
export const AFTER_LOGIN_COOKIE = 'wolha_next';

/**
 * 구글 로그인을 연다.
 *  - link: 지금의 익명 계정에 구글 계정을 이어 붙인다 (사주와 맛보기 기록이 그대로 남는다)
 *  - signin: 이미 가입한 구글 계정으로 들어간다
 * 돌아오는 주소는 Supabase의 Redirect URLs에 등록한 것과 글자까지 같아야 해서 뒤에 아무것도 붙이지 않는다.
 * 대신 돌아갈 곳을 쿠키에 적어 둔다.
 */
export async function startGoogle(mode: 'link' | 'signin', afterLogin?: string): Promise<{ ok: boolean }> {
  if (afterLogin) {
    document.cookie = `${AFTER_LOGIN_COOKIE}=${encodeURIComponent(afterLogin)}; path=/; max-age=900; samesite=lax`;
  }
  const options = { redirectTo: `${window.location.origin}/auth/callback` };
  const auth = getBrowserSupabase().auth;
  const { error } = mode === 'link'
    ? await auth.linkIdentity({ provider: 'google', options })
    : await auth.signInWithOAuth({ provider: 'google', options });
  return { ok: !error };
}
