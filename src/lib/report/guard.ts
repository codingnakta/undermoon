/**
 * 생성된 글이 표현 규칙과 분량 기준을 지켰는지 확인한다.
 * 프롬프트로 한 번 막고, 여기서 한 번 더 걸러 낸다.
 */
import type { ChapterContent, ChapterShape } from './schema';

interface BannedPattern {
  pattern: RegExp;
  reason: string;
}

/** 단정적인 예언이나 금지 주제로 볼 표현 */
export const BANNED_PATTERNS: BannedPattern[] = [
  { pattern: /(죽게|죽을|죽는다|사망|요절|단명)/, reason: '죽음을 예측하는 표현' },
  { pattern: /(병에 걸|암에 걸|수술을 (하게|받게)|큰 병|중병|불치)/, reason: '건강을 구체적으로 예측하는 표현' },
  { pattern: /(교통사고|사고를 당|사고가 난다|다치게 된다)/, reason: '사고를 예측하는 표현' },
  { pattern: /(임신(하게| 한다|할 거)|유산|아이가 생긴다|아이를 갖게)/, reason: '임신을 예측하는 표현' },
  { pattern: /(헤어진다|헤어지게 된다|이혼(한다|하게 된다|할 거)|파혼)/, reason: '이별을 단정하는 표현' },
  { pattern: /(망한다|망하게 된다|망할 거|파산|쫄딱)/, reason: '불운을 단정하는 표현' },
  { pattern: /(큰돈을 (번다|벌게 된다|잃는다|잃게 된다)|대박이 난다|떼돈)/, reason: '돈의 득실을 단정하는 표현' },
  { pattern: /(주식|코인|부동산|비트코인)을? ?(사라|사 둬|사야|투자해|넣어)/, reason: '투자 권유' },
  { pattern: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, reason: '이모지' },
  { pattern: /(^|\n)\s*([#*-]|\d+\.)\s/, reason: '마크다운·목록 기호' },
];

/** 문단 하나의 기본 최대 글자 수 */
export const DEFAULT_MAX_PARAGRAPH_LENGTH = 480;

export interface GuardResult {
  ok: boolean;
  problems: string[];
}

export function checkChapter(content: ChapterContent, shape: ChapterShape): GuardResult {
  const problems: string[] = [];
  const texts = [content.opening, content.headline, ...content.paragraphs, ...content.keywords];

  if (texts.some((t) => !t.trim())) problems.push('비어 있는 항목이 있음');
  const [pMin, pMax] = shape.paragraphs;
  if (content.paragraphs.length < pMin || content.paragraphs.length > pMax) {
    problems.push(`문단 수가 ${pMin === pMax ? pMin : `${pMin}~${pMax}`}개가 아님 (${content.paragraphs.length}개)`);
  }
  const [kMin, kMax] = shape.keywords;
  if (content.keywords.length < kMin || content.keywords.length > kMax) {
    problems.push(`키워드 수가 ${kMin === kMax ? kMin : `${kMin}~${kMax}`}개가 아님 (${content.keywords.length}개)`);
  }
  if (content.keywords.some((k) => k.length > 8)) problems.push('키워드가 너무 김');
  if (content.headline.length > 40) problems.push('headline이 너무 김');
  const maxLength = shape.maxParagraphLength ?? DEFAULT_MAX_PARAGRAPH_LENGTH;
  if (content.paragraphs.some((p) => p.length > maxLength)) problems.push(`문단이 너무 김 (${maxLength}자 이내)`);

  const joined = texts.join('\n');
  for (const { pattern, reason } of BANNED_PATTERNS) {
    const hit = joined.match(pattern);
    if (hit) problems.push(`${reason}: "${hit[0].trim()}"`);
  }
  return { ok: problems.length === 0, problems };
}
