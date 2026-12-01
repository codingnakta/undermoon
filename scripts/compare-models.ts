/**
 * 모델별 풀이 결과와 비용 비교.
 * 같은 사주로 무료 챕터(0, 1)를 여러 모델로 생성하고, 글과 토큰 사용량·비용을 출력한다.
 *
 * 실행: ANTHROPIC_API_KEY=... npx tsx scripts/compare-models.ts [결과를 저장할 json 경로]
 * 비교할 모델은 COMPARE_RUNS로 바꾼다. 예: COMPARE_RUNS=claude-opus-5-5:low,claude-sonnet-5-5:medium
 * 호출마다 실제 비용이 든다.
 */
import { writeFileSync } from 'node:fs';
import { costUsd, getLlmProvider } from '../src/lib/llm';
import type { LlmEffort } from '../src/lib/llm/config';
import { buildFacts } from '../src/lib/report/facts';
import { generateChapter } from '../src/lib/report/generate';
import { calculateSaju } from '../src/lib/saju';

const DEFAULT_RUNS = 'claude-opus-5-5:medium,claude-sonnet-5-5:medium,claude-haiku-5-5:medium';

const RUNS: Array<{ model: string; effort: LlmEffort }> = (process.env.COMPARE_RUNS ?? DEFAULT_RUNS)
  .split(',')
  .map((s) => {
    const [model, effort] = s.split(':');
    return { model: model!, effort: (effort ?? 'medium') as LlmEffort };
  });

/** 생성할 챕터. 기본은 무료 두 장. 예: COMPARE_CHAPTERS=0,1,2,3,4,5,6,7,8,9 */
const CHAPTER_NOS = (process.env.COMPARE_CHAPTERS ?? '0,1').split(',').map(Number);

const chart = calculateSaju({ year: 1997, month: 9, day: 21, hour: 7, minute: 40, calendar: 'solar', gender: 'female' });
const facts = buildFacts(chart, {
  nickname: '지안',
  questions: ['올해 이직해도 될까?'],
  preferredGender: 'male',
  today: { year: 2026, month: 12 },
});

const results: unknown[] = [];
for (const run of RUNS) {
  const provider = getLlmProvider(run);
  for (const chapterNo of CHAPTER_NOS) {
    try {
      const g = await generateChapter(provider, facts, chapterNo);
      const cost = costUsd(run.model, g.usage);
      const seconds = Math.round(g.durationMs / 100) / 10;
      results.push({ ...run, chapterNo, servedBy: g.model, attempts: g.attempts, seconds, usage: g.usage, costUsd: cost, content: g.content });
      console.log(`\n=== ${run.model} (${run.effort}) / ${chapterNo}장 / ${seconds}초 / 시도 ${g.attempts}회 / $${cost?.toFixed(4)} ===`);
      console.log(JSON.stringify(g.usage));
      console.log(`[${g.content.face}] ${g.content.opening}`);
      console.log(`<< ${g.content.headline} >>`);
      for (const p of g.content.paragraphs) console.log(`  ${p}`);
      if (g.content.keywords.length) console.log(`  키워드: ${g.content.keywords.join(' / ')}`);
    } catch (e) {
      console.log(`\n=== ${run.model} / ${chapterNo}장 실패: ${(e as Error).message}`);
      results.push({ ...run, chapterNo, error: (e as Error).message });
    }
  }
}
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(results, null, 1));
