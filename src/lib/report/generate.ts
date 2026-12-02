/**
 * 챕터 한 장을 생성한다. 규칙을 어긴 글이 나오면 고칠 점을 알려 주고 한 번 더 쓴다.
 */
import { addUsage, LlmError, ZERO_USAGE, type LlmProvider, type LlmUsage } from '@/lib/llm';
import type { ChartFacts } from './facts';
import { acceptOnLastAttempt, checkChapter } from './guard';
import { buildContextBlock, buildInstruction, CHAPTER_INSTRUCTIONS, shapeFor, WOLHA_SYSTEM_PROMPT } from './prompt';
import { ChapterContentSchema, type ChapterContent } from './schema';

export interface GeneratedChapter {
  chapterNo: number;
  content: ChapterContent;
  model: string;
  usage: LlmUsage;
  durationMs: number;
  attempts: number;
}

export const MAX_ATTEMPTS = 2;

export async function generateChapter(
  provider: LlmProvider, facts: ChartFacts, chapterNo: number,
): Promise<GeneratedChapter> {
  const def = CHAPTER_INSTRUCTIONS[chapterNo];
  if (!def) throw new Error(`지시가 없는 챕터: ${chapterNo}`);

  const questionCount = facts.사용자가_적은_질문.length;
  const shape = shapeFor(chapterNo, questionCount);
  const context = buildContextBlock(facts);
  let usage = ZERO_USAGE;
  let durationMs = 0;
  let retryNote: string | undefined;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const result = await provider.generateStructured({
      system: WOLHA_SYSTEM_PROMPT,
      context,
      instruction: buildInstruction(chapterNo, { retryNote, questionCount }),
      schema: ChapterContentSchema,
    });
    usage = addUsage(usage, result.usage);
    durationMs += result.durationMs;

    const content: ChapterContent = {
      ...result.data,
      opening: result.data.opening.trim(),
      headline: result.data.headline.trim(),
      paragraphs: result.data.paragraphs.map((p) => p.trim()),
      keywords: result.data.keywords.map((k) => k.trim()),
    };
    const guard = checkChapter(content, shape);
    if (guard.ok || (attempt === MAX_ATTEMPTS && acceptOnLastAttempt(guard))) {
      return { chapterNo, content, model: result.model, usage, durationMs, attempts: attempt };
    }
    retryNote = guard.problems.join(' / ');
  }
  throw new LlmError('invalid_output', `표현 규칙에 맞는 글을 만들지 못했습니다: ${retryNote}`);
}
