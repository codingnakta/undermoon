import type { Metadata, Viewport } from 'next';
import { Gowun_Batang, Noto_Serif_KR, Song_Myung } from 'next/font/google';
import { APP_NAME, APP_TAGLINE } from '@/config/app';
import './globals.css';

const songMyung = Song_Myung({ weight: '400', variable: '--font-song-myung', display: 'swap' });
const gowunBatang = Gowun_Batang({ weight: ['400', '700'], variable: '--font-gowun-batang', display: 'swap' });
const notoSerifKr = Noto_Serif_KR({ weight: ['600', '900'], variable: '--font-noto-serif-kr', display: 'swap' });

export const metadata: Metadata = {
  title: APP_NAME,
  description: `${APP_TAGLINE}. 달의 신선 월하가 내 사주를 풀어 주는 개인 사주 리포트.`,
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#161c26',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${songMyung.variable} ${gowunBatang.variable} ${notoSerifKr.variable}`}>
      <body>
        {/* 모바일 세로 화면 기준. 넓은 화면에서는 가운데에 같은 폭으로 보여 준다 */}
        <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-ground">{children}</div>
      </body>
    </html>
  );
}
