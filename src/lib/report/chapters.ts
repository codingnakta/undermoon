/**
 * 개인 사주 풀이의 열 개 챕터. 번호와 제목은 기획서 4번 그대로다.
 *
 * 공개 범위는 기획서와 다르다 (사용자 결정, 2026-12-02): 무료로 쓰는 장은 없다.
 * 결제 전에는 코드가 계산한 여덟 글자와 일간, 희귀도만 보여 주고, 풀이 열 장은 모두 결제한 뒤에 쓴다.
 * 결제하지 않는 방문자에게 모델 비용이 들지 않게 하려는 것이다. 풀이가 어떤 글인지는 견본(`/sample`)으로 보여 준다.
 */
import { DEFAULT_SAJU_CONFIG } from '@/lib/saju/config';

export interface ChapterDef {
  no: number;
  /** 목차에 쓰는 한자 번호 */
  mark: string;
  title: string;
  free: boolean;
}

export const CHAPTERS: ChapterDef[] = [
  { no: 0, mark: '序', title: '프롤로그', free: false },
  { no: 1, mark: '一', title: '나라는 사람', free: false },
  { no: 2, mark: '二', title: '내 기운 지도', free: false },
  { no: 3, mark: '三', title: '일과 돈', free: false },
  { no: 4, mark: '四', title: '사랑', free: false },
  { no: 5, mark: '五', title: '사람', free: false },
  { no: 6, mark: '六', title: '큰 흐름', free: false },
  { no: 7, mark: '七', title: `${DEFAULT_SAJU_CONFIG.targetYear}년`, free: false },
  { no: 8, mark: '八', title: '네가 물은 것', free: false },
  { no: 9, mark: '九', title: '월하의 편지', free: false },
];

export const FREE_CHAPTER_NOS = CHAPTERS.filter((c) => c.free).map((c) => c.no);
export const chapterOf = (no: number): ChapterDef | undefined => CHAPTERS.find((c) => c.no === no);
