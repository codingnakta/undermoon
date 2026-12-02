import Link from 'next/link';
import { ThreadPair, type ThreadPerson } from '@/components/thread';
import { ChapterHeading, TopBar, WolhaLine } from '@/components/ui';
import type { WolhaFace } from '@/lib/assets';
import { relationLabel } from '@/lib/compat/one-liner';
import type { CompatPreview } from '@/lib/data/friends';
import { ResultActions, type ResultState } from './ResultActions';

/** 실 가닥 수에 맞는 월하의 표정 */
const FACE_BY_STRANDS: Record<CompatPreview['strands'], WolhaFace> = {
  5: 'surprised', 4: 'warm', 3: 'smirk', 2: 'serious', 1: 'worried',
};

/** 궁합 맛보기: 점수, 실 가닥 수, 한 줄 평 */
export function ResultView({ token, sender, me, preview, state, hasReport, loginResult }: {
  token: string;
  sender: ThreadPerson;
  me: ThreadPerson;
  preview: CompatPreview;
  state: ResultState;
  hasReport: boolean;
  loginResult: 'exists' | 'failed' | null;
}) {
  return (
    <main className="flex flex-col gap-8 px-6 pb-10 pt-6">
      <TopBar />
      <ChapterHeading mark="붉은 실" title={relationLabel(preview.relation)} />

      <div className="rise pt-2">
        <ThreadPair left={sender} right={me} score={preview.score} strands={preview.strands} />
      </div>

      <WolhaLine face={FACE_BY_STRANDS[preview.strands]}>{preview.oneLiner}</WolhaLine>

      <div className="changsal" aria-hidden="true" />

      <ResultActions token={token} state={state} hasReport={hasReport} senderName={sender.nickname} loginResult={loginResult} />

      <div className="flex flex-col items-center gap-3">
        {state !== 'connected' && (
          <Link href={`/invite/${token}?again=1`} className="text-[13px] text-mist underline underline-offset-4">
            사이를 다시 고르기
          </Link>
        )}
        <p className="m-0 text-center text-xs text-mist">재미와 참고를 위한 콘텐츠입니다</p>
      </div>
    </main>
  );
}
