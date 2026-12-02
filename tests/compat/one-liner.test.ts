import { describe, expect, it } from 'vitest';
import { RELATIONS, bestKind, compatOneLiner, relationLabel } from '@/lib/compat/one-liner';
import { josa } from '@/lib/josa';
import { BANNED_PATTERNS } from '@/lib/report/guard';
import { calculateFriendCompatibility, calculateSaju } from '@/lib/saju';

const chart = (year: number, month: number, day: number) =>
  calculateSaju({ year, month, day, hour: null, calendar: 'solar', gender: 'female' });

describe('궁합 맛보기의 한 줄 평', () => {
  const strandsList = [1, 2, 3, 4, 5] as const;
  const bests = [null, '일간 천간합', '일지 육합', '반합', '오행 채워 줌', '용신 이로움', '일간 생', '같은 오행'];

  it('관계와 가닥 수마다 문장이 있고, 같은 입력이면 같은 문장이 나온다', () => {
    for (const { key } of RELATIONS) {
      for (const strands of strandsList) {
        const input = { strands, highlights: { best: null, caution: null } };
        const line = compatOneLiner(input, key);
        expect(line.length).toBeGreaterThan(10);
        expect(compatOneLiner(input, key)).toBe(line);
      }
    }
  });

  it('어떤 조합에서도 표현 규칙에 걸리는 말이 없다', () => {
    for (const { key } of RELATIONS) {
      for (const strands of strandsList) {
        for (const best of bests) {
          const line = compatOneLiner({ strands, highlights: { best, caution: null } }, key);
          for (const { pattern, reason } of BANNED_PATTERNS) {
            expect(pattern.test(line), `${reason}: ${line}`).toBe(false);
          }
        }
      }
    }
  });

  it('실제 계산 결과를 넣어도 문장이 나오고, 두 사람의 순서를 바꿔도 같다', () => {
    const a = chart(1997, 9, 21);
    const b = chart(1996, 3, 14);
    const ab = calculateFriendCompatibility(a, b);
    const ba = calculateFriendCompatibility(b, a);
    expect(ab.score).toBe(ba.score);
    expect(compatOneLiner(ab, 'friend')).toBe(compatOneLiner(ba, 'friend'));
  });

  it('저장용으로 줄인 값(종류만 남긴 것)으로도 같은 문장이 나오고, 글자는 남지 않는다', () => {
    const pairs: Array<[number, number, number]> = [[1996, 3, 14], [1998, 11, 2], [1969, 6, 27], [1995, 1, 8], [2001, 7, 30], [1988, 12, 12]];
    const me = chart(1997, 9, 21);
    for (const [y, m, d] of pairs) {
      const result = calculateFriendCompatibility(me, chart(y, m, d));
      const kind = bestKind(result.highlights.best);
      const stored = { strands: result.strands, highlights: { best: kind, caution: null } };
      for (const { key } of RELATIONS) expect(compatOneLiner(stored, key)).toBe(compatOneLiner(result, key));
      // 천간·지지 글자(갑을병정…, 자축인묘…)가 들어 있지 않다
      if (kind) expect(kind).not.toMatch(/[갑을병정무기경신임계자축인묘진사오미유술해]·/);
    }
  });

  it('관계 이름', () => {
    expect(relationLabel('lover')).toBe('연인 · 썸');
    expect(relationLabel('family')).toBe('가족');
    expect(relationLabel('coworker')).toBe('동료');
    expect(RELATIONS.map((r) => r.key)).toEqual(['lover', 'friend', 'family', 'coworker']);
  });
});

describe('조사', () => {
  it('받침이 있으면 이/은/을/과, 없으면 가/는/를/와', () => {
    expect(josa('지안', '이/가')).toBe('지안이');
    expect(josa('서하', '이/가')).toBe('서하가');
    expect(josa('도윤', '와/과')).toBe('도윤과');
    expect(josa('하루', '와/과')).toBe('하루와');
    expect(josa('달', '은/는')).toBe('달은');
    expect(josa('나', '을/를')).toBe('나를');
  });

  it('한글이 아닌 글자로 끝나면 받침이 없는 쪽으로 둔다', () => {
    expect(josa('Moon', '이/가')).toBe('Moon가');
    expect(josa('지안2', '은/는')).toBe('지안2는');
  });
});
