/**
 * 구글 로그인을 마치고 돌아오는 주소. 받은 코드를 로그인 상태(쿠키)로 바꾼다.
 */
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getServerSupabase } from '@/lib/supabase/server';

/** 돌아갈 곳은 사이트 안의 경로만 허용한다 */
function safeNext(value: string | null): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null;
  return value;
}

/** 쿠키에 적어 둔 돌아갈 곳. 초대 링크의 궁합 맛보기 화면만 허용한다 */
function nextFromCookie(value: string | undefined): string | null {
  if (!value) return null;
  let path: string;
  try {
    path = decodeURIComponent(value);
  } catch {
    return null;
  }
  return /^\/invite\/[A-Za-z0-9_-]{16,64}\/result$/.test(path) ? path : null;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const cookieStore = await cookies();
  const next =
    safeNext(url.searchParams.get('next')) ?? nextFromCookie(cookieStore.get('wolha_next')?.value) ?? '/report/preview';
  cookieStore.delete('wolha_next');
  const code = url.searchParams.get('code');
  const errorCode = url.searchParams.get('error_code') ?? url.searchParams.get('error');

  if (code) {
    const supabase = await getServerSupabase();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }

  // 이미 다른 계정에 연결된 구글 계정이면 화면에서 그 계정으로 로그인하도록 안내한다
  const reason = errorCode === 'identity_already_exists' ? 'exists' : 'failed';
  const back = new URL(next, url.origin);
  back.searchParams.set('login', reason);
  return NextResponse.redirect(back);
}
