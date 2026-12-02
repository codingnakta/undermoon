import Image from 'next/image';
import { HeroVideo } from '@/components/HeroVideo';
import { SiteFooter } from '@/components/legal';
import { PrimaryLink } from '@/components/ui';
import { APP_NAME, APP_NAME_HANJA } from '@/config/app';
import { ASSETS, KEYVISUAL_VIDEO_READY } from '@/lib/assets';

export default function LandingPage() {
  return (
    <main className="flex min-h-dvh flex-col">
      <div className="relative h-[64dvh] min-h-[420px] shrink-0">
        <Image
          src={ASSETS.keyvisual}
          alt="보름달 아래에서 붉은 실을 건네는 월하"
          fill
          priority
          sizes="(max-width: 430px) 100vw, 430px"
          className="object-cover object-top"
        />
        {/* 같은 그림을 움직이게 만든 영상. 재생이 시작되면 그림 위에 겹쳐 나타난다 */}
        {KEYVISUAL_VIDEO_READY && <HeroVideo src={ASSETS.keyvisualVideo} className="object-cover object-top" />}
        <div className="night-fade absolute inset-0" aria-hidden="true" />

        <div className="night-top absolute inset-x-0 top-0 h-24" aria-hidden="true" />

        <div className="text-on-art absolute inset-x-6 top-6 flex items-center justify-between text-[13px] text-moon">
          <span className="tracking-[3px]">{APP_NAME_HANJA}</span>
          <span>사주 풀이</span>
        </div>

        <div className="absolute right-[22px] top-[76px] flex flex-col items-center gap-3">
          <h1 className="text-on-art vertical-text m-0 font-display text-[46px] font-normal leading-none tracking-[8px] text-moon">
            {APP_NAME}
          </h1>
          <Image src={ASSETS.seal} alt="월하의 낙관" width={72} height={70} className="h-[35px] w-9" />
        </div>
      </div>

      <div className="flex grow flex-col gap-5 px-6 pb-8">
        <div className="changsal" aria-hidden="true" />

        <div className="flex flex-col gap-2.5">
          <p className="m-0 font-display text-[25px] leading-[1.45] text-moon">
            어디 보자,
            <br />
            네 사주가 꽤 재밌는데?
          </p>
          <p className="m-0 text-sm leading-[1.7] text-mist">
            인연을 붉은 실로 잇는 달의 신선 월하가
            <br />
            네 여덟 글자를 하나씩 풀어 줄게.
          </p>
        </div>

        <div className="mt-auto flex flex-col gap-3 pt-2">
          <PrimaryLink href="/start">내 사주 펼쳐 보기</PrimaryLink>
          <p className="m-0 text-center text-[13px] text-mist">여덟 글자와 「나라는 사람」까지는 그냥 보여 줄게</p>
        </div>
        <SiteFooter className="pt-3" />
      </div>
    </main>
  );
}
