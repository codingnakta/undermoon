/**
 * 궁합 풀이(두 기운의 만남, 관계별 풀이, 서로 조심할 것)를 한 번의 호출로 생성한다.
 * 규칙을 어긴 글이 나오면 고칠 점을 알려 주고 한 번 더 쓴다.
 */
import { addUsage, LlmError, ZERO_USAGE, type LlmProvider, type LlmUsage } from '@/lib/llm';
import {
  acceptOnLastAttempt, BANNED_PATTERNS, DEFAULT_MAX_PARAGRAPH_LENGTH, hasWrittenTone, TONE_PROBLEM, type GuardResult,
} from '@/lib/report/guard';
import type { CompatFacts } from './facts';
import { buildCompatContext, buildCompatInstruction, WOLHA_COMPAT_SYSTEM_PROMPT } from './prompt';
import { COMPAT_SHAPE, CompatContentSchema, type CompatContent } from './schema';

/** 궁합 풀이에서 더 막는 표현: 관계의 끝이나 결혼을 단정하는 말 */
const COMPAT_BANNED: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /(오래 못 간다|오래가지 못|끝이 난다|끝나게 된다|깨진다|깨지게 된다)/, reason: '관계의 끝을 단정하는 표현' },
  { pattern: /(결혼(한다|하게 된다|할 거|할 사이))/, reason: '결혼을 단정하는 표현' },
  { pattern: /[一-鿿]/, reason: '한자' },
];

export function checkCompat(content: CompatContent, names: { first: string; second: string }): GuardResult {
  const problems: string[] = [];
  const sections = [['meeting', content.meeting], ['relation', content.relation], ['caution', content.caution]] as const;
  const texts = [content.opening, ...sections.flatMap(([, s]) => [s.headline, ...s.paragraphs])];

  if (texts.some((t) => !t.trim())) problems.push('비어 있는 항목이 있음');
  for (const [key, section] of sections) {
    if (section.paragraphs.length !== COMPAT_SHAPE[key]) {
      problems.push(`${key}의 문단 수가 ${COMPAT_SHAPE[key]}개가 아님 (${section.paragraphs.length}개)`);
    }
    if (section.headline.length > 45) problems.push(`${key}의 headline이 너무 김`);
    if (section.paragraphs.some((p) => p.length > DEFAULT_MAX_PARAGRAPH_LENGTH)) {
      problems.push(`${key}의 문단이 너무 김 (${DEFAULT_MAX_PARAGRAPH_LENGTH}자 이내)`);
    }
  }
  // 조심할 것은 첫째 사람, 둘째 사람 순서로 한 문단씩이다
  const [forFirst, forSecond] = content.caution.paragraphs;
  if (forFirst !== undefined && !forFirst.includes(names.first)) problems.push('caution의 첫 문단이 첫째 사람의 별명을 부르지 않음');
  if (forSecond !== undefined && !forSecond.includes(names.second)) problems.push('caution의 둘째 문단이 둘째 사람의 별명을 부르지 않음');

  const joined = texts.join('\n');
  for (const { pattern, reason } of [...BANNED_PATTERNS, ...COMPAT_BANNED]) {
    const hit = joined.match(pattern);
    if (hit) problems.push(`${reason}: "${hit[0].trim()}"`);
  }
  if (hasWrittenTone([content.opening, ...sections.flatMap(([, s]) => s.paragraphs)])) problems.push(TONE_PROBLEM);
  return { ok: problems.length === 0, problems };
}

export interface GeneratedCompat {
  content: CompatContent;
  model: string;
  usage: LlmUsage;
  durationMs: number;
  attempts: number;
}

export const MAX_ATTEMPTS = 2;

const trimSection = (s: CompatContent['meeting']) => ({ headline: s.headline.trim(), paragraphs: s.paragraphs.map((p) => p.trim()) });

export async function generateCompat(provider: LlmProvider, facts: CompatFacts): Promise<GeneratedCompat> {
  const names = { first: facts.첫째_사람.별명, second: facts.둘째_사람.별명 };
  const context = buildCompatContext(facts);
  let usage = ZERO_USAGE;
  let durationMs = 0;
  let retryNote: string | undefined;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const result = await provider.generateStructured({
      system: WOLHA_COMPAT_SYSTEM_PROMPT,
      context,
      instruction: buildCompatInstruction(facts, retryNote),
      schema: CompatContentSchema,
    });
    usage = addUsage(usage, result.usage);
    durationMs += result.durationMs;

    const content: CompatContent = {
      face: result.data.face,
      opening: result.data.opening.trim(),
      meeting: trimSection(result.data.meeting),
      relation: trimSection(result.data.relation),
      caution: trimSection(result.data.caution),
    };
    const guard = checkCompat(content, names);
    if (guard.ok || (attempt === MAX_ATTEMPTS && acceptOnLastAttempt(guard))) {
      return { content, model: result.model, usage, durationMs, attempts: attempt };
    }
    retryNote = guard.problems.join(' / ');
  }
  throw new LlmError('invalid_output', `표현 규칙에 맞는 글을 만들지 못했습니다: ${retryNote}`);
}
