/**
 * 개인 사주 리포트의 열 개 챕터. 번호·제목·공개 범위는 기획서 4번 그대로다.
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
  { no: 0, mark: '序', title: '프롤로그', free: true },
  { no: 1, mark: '一', title: '나라는 사람', free: true },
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
