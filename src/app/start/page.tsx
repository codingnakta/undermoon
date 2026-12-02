import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { APP_NAME, APP_NAME_HANJA } from '@/config/app';
import { SiteFooter } from '@/components/legal';
import { ASSETS } from '@/lib/assets';
import { loadStartPrefill, type StartPrefill } from '@/lib/data/friends';
import { getCurrentUser } from '@/lib/supabase/server';
import { StartForm } from './StartForm';

export const metadata: Metadata = { title: `정보 입력 · ${APP_NAME}` };

export default async function StartPage() {
  // 이미 사주를 만든 계정이면 바로 결과로 보낸다 (한 계정에 사주 하나)
  const { supabase, user } = await getCurrentUser();
  let prefill: StartPrefill | null = null;
  if (user) {
    const { data } = await supabase.from('reports').select('id').eq('user_id', user.id).maybeSingle();
    if (data) redirect('/report/preview');
    // 초대 링크로 들어와 이미 적은 별명과 생년월일은 다시 묻지 않는다
    prefill = await loadStartPrefill(supabase, user.id);
  }

  return (
    <main className="flex flex-col gap-8 px-6 pb-10 pt-6">
      <div className="flex items-center justify-between text-[13px] text-mist">
        <Link href="/" className="flex items-center gap-1.5 text-mist no-underline hover:text-moon" aria-label="처음으로">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M10 3 5 8l5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          처음으로
        </Link>
        <span className="tracking-[3px]">{APP_NAME_HANJA}</span>
      </div>

      <div className="relative -mx-6 h-[250px] overflow-hidden">
        <div className="moon absolute -right-8 top-4 size-[230px] rounded-full" aria-hidden="true" />
        <Image
          src={ASSETS.pose('greet')}
          alt="손을 내밀어 인사하는 월하"
          width={543}
          height={724}
          priority
          className="absolute -right-3 top-2 h-[330px] w-auto"
        />
        <div className="absolute bottom-6 left-6 flex w-[46%] flex-col gap-2">
          <span className="text-xs tracking-[2px] text-thread-soft">월하</span>
          <h1 className="m-0 font-display text-[24px] font-normal leading-[1.45] text-moon">
            반가워.
            <br />
            네 얘기부터
            <br />
            들어 볼까.
          </h1>
        </div>
      </div>

      <div className="changsal -mt-8" aria-hidden="true" />

      <StartForm prefill={prefill} />
      <SiteFooter />
    </main>
  );
}
