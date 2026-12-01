/**
 * 모든 페이지 요청에서 로그인 토큰을 갱신해 쿠키에 다시 담는다.
 * (서버 컴포넌트는 쿠키를 쓸 수 없어서 이 단계가 필요하다)
 */
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '@/config/supabase';

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        for (const { name, value } of toSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
      },
    },
  });

  // 토큰이 만료됐으면 여기서 갱신된다
  await supabase.auth.getUser();
  return response;
}

export const config = {
  // 그림과 정적 파일은 건너뛴다
  matcher: ['/((?!_next/static|_next/image|assets/|favicon.ico|.*\\.(?:png|jpg|jpeg|webp|svg|ico)$).*)'],
};
