/**
 * 약관·개인정보 처리방침·환불 규정 화면의 틀과, 모든 화면 아래에 놓는 운영자 정보.
 * 이 문서들은 월하의 말투가 아니라 일반적인 안내문의 말투로 쓴다.
 */
import Link from 'next/link';
import type { ReactNode } from 'react';
import { APP_NAME, CONTACT_EMAIL, LEGAL_VERSION, OPERATOR_NAME, OPERATOR_REPRESENTATIVE } from '@/config/app';

export const LEGAL_LINKS = [
  { href: '/terms', label: '이용약관' },
  { href: '/privacy', label: '개인정보 처리방침' },
  { href: '/refund', label: '환불 규정' },
] as const;

/** 화면 맨 아래: 안내 한 줄, 문서 링크, 운영자 정보 */
export function SiteFooter({ className = '' }: { className?: string }) {
  return (
    <footer className={`flex flex-col items-center gap-2 text-center text-xs leading-[1.6] text-mist ${className}`}>
      <p className="m-0">재미와 참고를 위한 콘텐츠입니다</p>
      <nav aria-label="약관과 정책" className="flex flex-wrap justify-center gap-x-3 gap-y-1">
        {LEGAL_LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="text-mist underline underline-offset-4 hover:text-moon">
            {link.label}
          </Link>
        ))}
        {/* 계정 삭제(탈퇴)로 가는 길 */}
        <Link href="/account" className="text-mist underline underline-offset-4 hover:text-moon">
          내 계정
        </Link>
      </nav>
      <p className="m-0">
        운영 {OPERATOR_NAME} · 대표 {OPERATOR_REPRESENTATIVE}
        <br />
        문의{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-mist underline underline-offset-4 hover:text-moon">
          {CONTACT_EMAIL}
        </a>
      </p>
    </footer>
  );
}

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex flex-col gap-8 px-6 pb-12 pt-6">
      <div className="flex items-center justify-between text-[13px] text-mist">
        <Link href="/" className="text-mist no-underline hover:text-moon">
          {APP_NAME}
        </Link>
        <nav aria-label="약관과 정책" className="flex gap-3">
          {LEGAL_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="text-mist underline underline-offset-4 hover:text-moon">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="flex flex-col gap-3">
        <div className="changsal" aria-hidden="true" />
        <h1 className="m-0 font-display text-[26px] font-normal tracking-[1px] text-moon">{title}</h1>
        <p className="m-0 text-[13px] text-mist">시행일 {LEGAL_VERSION.replaceAll('-', '. ')}.</p>
      </div>
      <div className="flex flex-col gap-8">{children}</div>
      <SiteFooter />
    </main>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 font-display text-[19px] font-normal text-brass">{title}</h2>
      <div className="flex flex-col gap-2.5 text-[14.5px] leading-[1.8] text-moon/90 [&_li]:mt-1 [&_ol]:m-0 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:m-0 [&_ul]:m-0 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}

/** 표: 좁은 화면에서 옆으로 넘겨 본다 */
export function LegalTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="-mx-6 overflow-x-auto px-6">
      <table className="w-full min-w-[520px] border-collapse text-left text-[13px] leading-[1.6]">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="border-b border-brass/60 px-2 py-2 font-normal text-brass first:pl-0">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j} className="border-b border-moon/15 px-2 py-2 align-top text-moon/90 first:pl-0">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
