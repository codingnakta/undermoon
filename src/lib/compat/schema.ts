/**
 * 모델이 돌려주는 궁합 풀이의 형식. 붉은 실(점수, 가닥 수, 한 줄 평)은 코드가 내므로 여기에 없다.
 */
import { z } from 'zod';
import { WOLHA_FACES } from '@/lib/report/schema';

const Section = z.object({
  headline: z.string().describe('이 섹션의 핵심을 담은 한 줄'),
  paragraphs: z.array(z.string()).describe('본문 문단들'),
});

export const CompatContentSchema = z.object({
  face: z.enum(WOLHA_FACES).describe('둘의 실을 보고 난 월하의 표정'),
  opening: z.string().describe('두 사람에게 건네는 월하의 한마디. 1~2문장'),
  meeting: Section.describe('두 기운의 만남'),
  relation: Section.describe('관계별 풀이'),
  caution: Section.describe('서로 조심할 것. 문단은 두 개이고 첫째 사람, 둘째 사람 순서다'),
});

export type CompatContent = z.infer<typeof CompatContentSchema>;

/** 섹션별 문단 수 */
export const COMPAT_SHAPE = { meeting: 3, relation: 3, caution: 2 } as const;

/** 화면에 그릴 "서로 채워 주는 기운". 코드가 계산한 값이다 */
export interface ElementGift {
  /** 기운을 주는 쪽. first는 실을 보낸 사람, second는 받은 사람 */
  from: 'first' | 'second';
  element: 'wood' | 'fire' | 'earth' | 'metal' | 'water';
  reason: 'fills-lacking' | 'favorable-day-master';
}

/** DB에 저장하고 화면에 내려 주는 궁합 풀이 */
export interface CompatReportContent extends CompatContent {
  gifts: ElementGift[];
}
