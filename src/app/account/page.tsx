import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalSection, SiteFooter } from '@/components/legal';
import { PrimaryLink, TopBar } from '@/components/ui';
import { APP_NAME } from '@/config/app';
import { getCurrentUser } from '@/lib/supabase/server';
import { DeleteAccount } from './DeleteAccount';

export const metadata: Metadata = { title: `내 계정 · ${APP_NAME}`, robots: { index: false, follow: false } };

export default async function AccountPage() {
  const { supabase, user } = await getCurrentUser();
  const profile = user ? await supabase.from('profiles').select('nickname').eq('id', user.id).maybeSingle() : null;
  const nickname = (profile?.data?.nickname as string | undefined) ?? null;

  return (
    <main className="flex flex-col gap-8 px-6 pb-12 pt-6">
      <TopBar
        right={
          <Link href="/report" className="text-brass underline underline-offset-4">
            내 풀이
          </Link>
        }
      />
      <div className="flex flex-col gap-3">
        <div className="changsal" aria-hidden="true" />
        <h1 className="m-0 font-display text-[26px] font-normal tracking-[1px] text-moon">내 계정</h1>
      </div>

      {!user ? (
        <div className="flex flex-col gap-5 text-center">
          <p className="m-0 text-[15px] text-moon">지금 로그인한 계정이 없어.</p>
          <PrimaryLink href="/start">내 사주 펼쳐 보기</PrimaryLink>
        </div>
      ) : (
        <>
          <p className="m-0 text-[15px] leading-[1.7] text-moon">
            {nickname ? `${nickname}, ` : ''}
            {user.is_anonymous ? '아직 로그인하지 않은 임시 계정이야.' : '구글로 로그인한 계정이야.'}
          </p>
          <LegalSection title="계정을 지우면">
            <ul>
              <li>별명, 생년월일시, 사주, 풀이, 인연의 초상이 모두 지워져.</li>
              <li>보낸 초대 링크와 이어진 사람들, 둘의 궁합 풀이도 함께 지워져. 상대의 목록에서도 사라져.</li>
              <li>결제 기록은 법에 따라 5년 동안 남지만, 누구의 결제인지는 지워져.</li>
              <li>지운 뒤에는 되돌릴 수 없어. 다시 쓰려면 처음부터 새로 입력해야 하고, 결제한 풀이도 돌아오지 않아.</li>
            </ul>
          </LegalSection>
          <DeleteAccount />
        </>
      )}
      <SiteFooter />
    </main>
  );
}
