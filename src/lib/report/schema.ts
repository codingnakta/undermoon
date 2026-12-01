/**
 * 모델이 돌려주는 챕터 한 장의 형식.
 */
import { z } from 'zod';

export const WOLHA_FACES = ['smirk', 'serious', 'surprised', 'worried', 'warm'] as const;

export const ChapterContentSchema = z.object({
  face: z.enum(WOLHA_FACES).describe('이 챕터를 말할 때의 월하 표정'),
  opening: z.string().describe('챕터를 여는 월하의 한마디. 1~2문장'),
  headline: z.string().describe('이 챕터의 핵심을 담은 한 줄'),
  paragraphs: z.array(z.string()).describe('본문 문단들'),
  keywords: z.array(z.string()).describe('짧은 낱말들. 챕터 지시가 요구할 때만 채운다'),
});

export type ChapterContent = z.infer<typeof ChapterContentSchema>;

/** 챕터별 분량 기준. 생성 뒤 검사에 쓴다 */
export interface ChapterShape {
  paragraphs: [min: number, max: number];
  keywords: [min: number, max: number];
  /** 문단 하나의 최대 글자 수. 없으면 기본값 */
  maxParagraphLength?: number;
}
