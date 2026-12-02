import { describe, expect, it } from 'vitest';
import {
  calculateCompatibility, calculateFriendCompatibility, calculateSaju, compatProfile, COMPAT_RULES, strandsOf,
} from '@/lib/saju';
import { branchRelations, stemRelations } from '@/lib/saju/relations';
import { rarityOf, RARITY_GRADE_CUTS } from '@/lib/saju/rarity';
import table from '@/lib/saju/rarity-table.json';
import { BRANCHES, STEMS } from '@/lib/saju/constants';
import type { BirthInput, SajuChart } from '@/lib/saju';
import { buildRarityTable } from '../../scripts/build-rarity-table';
import { seededRandom } from './oracle';

const b = (ko: string) => BRANCHES.findIndex((x) => x.ko === ko);
const s = (ko: string) => STEMS.findIndex((x) => x.ko === ko);

function randomChart(rnd: () => number, hourKnown = true): SajuChart {
  const input: BirthInput = {
    year: 1970 + Math.floor(rnd() * 40), month: 1 + Math.floor(rnd() * 12), day: 1 + Math.floor(rnd() * 28),
    hour: hourKnown ? Math.floor(rnd() * 24) : null, minute: Math.floor(rnd() * 60),
    calendar: 'solar', gender: rnd() < 0.5 ? 'male' : 'female',
  };
  return calculateSaju(input);
}

describe('합·충·형·해 판정', () => {
  it('지지', () => {
    expect(branchRelations(b('자'), b('축'))).toEqual(['육합']);
    expect(branchRelations(b('오'), b('미'))).toEqual(['육합']);
    expect(branchRelations(b('자'), b('오'))).toEqual(['충']);
    expect(branchRelations(b('신'), b('진'))).toEqual(['반합']);
    expect(branchRelations(b('인'), b('신'))).toEqual(['충', '형']);
    expect(branchRelations(b('사'), b('신'))).toEqual(['육합', '형']);
    expect(branchRelations(b('인'), b('사'))).toEqual(['형', '해']);
    expect(branchRelations(b('자'), b('묘'))).toEqual(['형']);
    expect(branchRelations(b('유'), b('술'))).toEqual(['해']);
    expect(branchRelations(b('진'), b('진'))).toEqual(['자형']);
    expect(branchRelations(b('인'), b('인'))).toEqual(['같은 지지']);
    expect(branchRelations(b('자'), b('인'))).toEqual([]);
  });

  it('지지 관계는 순서를 바꿔도 같다', () => {
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
      expect(branchRelations(i, j)).toEqual(branchRelations(j, i));
    }
  });

  it('충은 6쌍, 육합은 6쌍, 해는 6쌍이다', () => {
    const count = (type: string) => {
      let n = 0;
      for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) if (branchRelations(i, j).includes(type as never)) n++;
      return n;
    };
    expect(count('충')).toBe(6);
    expect(count('육합')).toBe(6);
    expect(count('해')).toBe(6);
    expect(count('반합')).toBe(12);
  });

  it('천간', () => {
    expect(stemRelations(s('갑'), s('기'))).toEqual(['천간합']);
    expect(stemRelations(s('무'), s('계'))).toEqual(['천간합']);
    expect(stemRelations(s('갑'), s('경'))).toEqual(['천간충']);
    expect(stemRelations(s('정'), s('계'))).toEqual(['천간충']);
    expect(stemRelations(s('갑'), s('을'))).toEqual(['같은 오행']);
    expect(stemRelations(s('갑'), s('병'))).toEqual(['생']);
    expect(stemRelations(s('갑'), s('무'))).toEqual(['극']);
    for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) {
      expect(stemRelations(i, j)).toEqual(stemRelations(j, i));
      expect(stemRelations(i, j)).toHaveLength(1);
    }
  });
});

describe('궁합 점수', () => {
  it('같은 두 사람은 항상 같은 점수가 나온다', () => {
    const a = calculateSaju({ year: 1995, month: 3, day: 14, hour: 8, minute: 30, calendar: 'solar', gender: 'female' });
    const c = calculateSaju({ year: 1993, month: 11, day: 2, hour: 21, minute: 5, calendar: 'solar', gender: 'male' });
    const first = calculateCompatibility(a, c);
    for (let i = 0; i < 20; i++) expect(calculateCompatibility(a, c)).toEqual(first);
    // 사주를 다시 계산해도 같다
    const a2 = calculateSaju({ year: 1995, month: 3, day: 14, hour: 8, minute: 30, calendar: 'solar', gender: 'female' });
    expect(calculateCompatibility(a2, c).score).toBe(first.score);
  });

  it('무작위 2,000쌍: 순서를 바꿔도 점수·가닥 수·요약이 같고, 점수는 50~99다', () => {
    const rnd = seededRandom(99);
    for (let i = 0; i < 2000; i++) {
      const x = randomChart(rnd, rnd() > 0.2);
      const y = randomChart(rnd, rnd() > 0.2);
      const xy = calculateCompatibility(x, y);
      const yx = calculateCompatibility(y, x);
      expect(xy.score).toBe(yx.score);
      expect(xy.strands).toBe(yx.strands);
      expect(xy.rawPoints).toBe(yx.rawPoints);
      expect(xy.highlights).toEqual(yx.highlights);
      expect(xy.score).toBeGreaterThanOrEqual(COMPAT_RULES.min);
      expect(xy.score).toBeLessThanOrEqual(COMPAT_RULES.max);
      expect(Number.isInteger(xy.score)).toBe(true);
    }
  });

  it('점수는 문서에 적은 산식 그대로다 (요소별 점수의 합 → 환산)', () => {
    const rnd = seededRandom(5);
    for (let i = 0; i < 300; i++) {
      const r = calculateCompatibility(randomChart(rnd), randomChart(rnd));
      const sum = r.dayStem.points + r.branches.reduce((t, x) => t + x.points, 0) + r.complements.reduce((t, x) => t + x.points, 0);
      expect(r.rawPoints).toBeCloseTo(sum, 5);
      const expected = Math.max(50, Math.min(99, Math.round(COMPAT_RULES.base + r.rawPoints * COMPAT_RULES.scale)));
      expect(r.score).toBe(expected);
    }
  });

  it('일간이 합이고 일지가 육합이면 점수가 높고, 충이면 낮다', () => {
    const find = (pred: (x: SajuChart, y: SajuChart) => boolean) => {
      const rnd = seededRandom(31);
      for (let i = 0; i < 200000; i++) {
        const x = randomChart(rnd);
        const y = randomChart(rnd);
        if (pred(x, y)) return calculateCompatibility(x, y);
      }
      throw new Error('사례를 찾지 못함');
    };
    const good = find((x, y) =>
      stemRelations(x.pillars.day.stem.index, y.pillars.day.stem.index)[0] === '천간합' &&
      branchRelations(x.pillars.day.branch.index, y.pillars.day.branch.index).includes('육합'));
    expect(good.dayStem.points).toBe(14);
    expect(good.branches.find((r) => r.position === 'day')!.points).toBeGreaterThanOrEqual(5);
    const bad = find((x, y) =>
      stemRelations(x.pillars.day.stem.index, y.pillars.day.stem.index)[0] === '천간충' &&
      branchRelations(x.pillars.day.branch.index, y.pillars.day.branch.index).includes('충'));
    expect(bad.dayStem.points).toBe(-8);
    expect(good.score).toBeGreaterThan(bad.score);
    expect(bad.highlights.caution).not.toBeNull();
  });

  it('한쪽이 시간을 몰라도 계산되고, 시지는 비교에서 빠진다', () => {
    const rnd = seededRandom(11);
    const r = calculateCompatibility(randomChart(rnd, false), randomChart(rnd, true));
    expect(r.branches.map((x) => x.position)).toEqual(['year', 'month', 'day']);
  });

  it('붉은 실 가닥 수는 점수 구간으로 정해진다', () => {
    expect([50, 59, 60, 69, 70, 79, 80, 89, 90, 99].map(strandsOf)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  });

  it('점수 분포가 한쪽으로 몰리지 않는다 (무작위 5,000쌍)', () => {
    const rnd = seededRandom(2027);
    const scores: number[] = [];
    for (let i = 0; i < 5000; i++) scores.push(calculateCompatibility(randomChart(rnd), randomChart(rnd)).score);
    scores.sort((x, y) => x - y);
    const median = scores[2500]!;
    expect(median).toBeGreaterThanOrEqual(70);
    expect(median).toBeLessThanOrEqual(82);
    const share = (pred: (n: number) => boolean) => scores.filter(pred).length / scores.length;
    expect(share((n) => n === 50)).toBeLessThan(0.03); // 바닥에 걸리는 비율
    expect(share((n) => n >= 90)).toBeLessThan(0.15);
    expect(share((n) => n >= 90)).toBeGreaterThan(0.02);
    expect(new Set(scores).size).toBeGreaterThan(35); // 다양한 점수가 나온다
  });
});

describe('희귀도', () => {
  it('저장된 빈도표는 스크립트로 다시 만든 것과 완전히 같다', () => {
    expect(buildRarityTable()).toEqual(table);
  });

  it('표본 수: 22,280일 × 12시진 / 22,280일', () => {
    const sum = (t: Record<string, number>) => Object.values(t).reduce((x, y) => x + y, 0);
    expect(sum(table.six)).toBe(22280);
    expect(sum(table.eight)).toBe(22280 * 12);
  });

  it('등급별 인구 비율이 구간과 맞는다', () => {
    for (const [freq, total] of [[table.eight, 8], [table.six, 6]] as const) {
      const all = Object.values(freq).reduce((x, y) => x + y, 0);
      const byGrade = [0, 0, 0, 0, 0, 0];
      for (const [key, count] of Object.entries(freq)) {
        const vector = key.split(',').map(Number);
        expect(vector.reduce((x, y) => x + y, 0)).toBe(total);
        const r = rarityOf(vector);
        byGrade[r.grade]! += count / all;
        const cut = RARITY_GRADE_CUTS.find(([, g]) => g === r.grade)![0];
        expect(r.topPercent).toBeLessThanOrEqual(cut);
      }
      // 누적 비율이 등급 구간(1%, 5%, 15%, 40%)을 넘지 않는다
      expect(byGrade[1]!).toBeLessThanOrEqual(0.01);
      expect(byGrade[1]! + byGrade[2]!).toBeLessThanOrEqual(0.05);
      expect(byGrade[1]! + byGrade[2]! + byGrade[3]!).toBeLessThanOrEqual(0.15);
      expect(byGrade[1]! + byGrade[2]! + byGrade[3]! + byGrade[4]!).toBeLessThanOrEqual(0.40);
      expect(byGrade[5]!).toBeGreaterThan(0.5);
      expect(byGrade[1]!).toBeGreaterThan(0);
    }
  });

  it('더 드문 구성이 더 높은 등급을 받는다', () => {
    const common = rarityOf([2, 2, 2, 1, 1]);
    const rare = rarityOf([6, 0, 0, 0, 2]);
    expect(rare.sharePercent).toBeLessThan(common.sharePercent);
    expect(rare.grade).toBeLessThan(common.grade);
    expect(rarityOf([8, 0, 0, 0, 0]).grade).toBe(1); // 표본에 한 번도 없던 구성
  });

  it('사주 결과에 희귀도가 들어간다', () => {
    const c = calculateSaju({ year: 2000, month: 1, day: 1, hour: 12, minute: 0, calendar: 'solar', gender: 'male' });
    expect(c.rarity).toEqual(rarityOf([1, 3, 3, 0, 1]));
  });
});

describe('서비스에서 쓰는 궁합 (시주를 빼고 본다)', () => {
  const make = (year: number, month: number, day: number, hour: number | null) =>
    calculateSaju({ year, month, day, hour, minute: 0, calendar: 'solar', gender: 'female' });

  it('태어난 시간을 알든 모르든 같은 두 사람은 같은 점수다', () => {
    const rnd = seededRandom(606);
    let compared = 0;
    for (let i = 0; i < 300; i++) {
      const [y1, m1, d1] = [1975 + Math.floor(rnd() * 30), 1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28)];
      const [y2, m2, d2] = [1975 + Math.floor(rnd() * 30), 1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28)];
      // 낮 시간대: 날이 바뀌는 시점과 멀어서 일주가 시간 모름과 같다
      const [a, aNoHour, b, bNoHour] = [make(y1, m1, d1, 10), make(y1, m1, d1, null), make(y2, m2, d2, 15), make(y2, m2, d2, null)];
      // 절기가 드는 날은 시간에 따라 월주가 달라질 수 있다. 그런 날은 "같은 사주"가 아니므로 건너뛴다
      const three = (c: SajuChart) => [c.pillars.year, c.pillars.month, c.pillars.day].map((x) => x.hanja).join(' ');
      if (three(a) !== three(aNoHour) || three(b) !== three(bNoHour)) continue;
      const withHours = calculateFriendCompatibility(a, b);
      expect(calculateFriendCompatibility(aNoHour, b).score).toBe(withHours.score);
      expect(calculateFriendCompatibility(aNoHour, bNoHour).score).toBe(withHours.score);
      expect(calculateFriendCompatibility(aNoHour, bNoHour).highlights).toEqual(withHours.highlights);
      compared++;
    }
    expect(compared).toBeGreaterThan(270);
  });

  it('시지는 비교하지 않고, 순서를 바꿔도 같다', () => {
    const a = make(1995, 3, 14, 8);
    const b = make(1993, 11, 2, 21);
    const ab = calculateFriendCompatibility(a, b);
    expect(ab.branches.map((x) => x.position)).toEqual(['year', 'month', 'day']);
    expect(calculateFriendCompatibility(b, a).score).toBe(ab.score);
    expect(ab.score).toBeGreaterThanOrEqual(50);
    expect(ab.score).toBeLessThanOrEqual(99);
  });

  it('시주를 뺀 모습은 여섯 글자로 오행을 다시 센다', () => {
    const p = compatProfile(make(2000, 1, 1, 12));
    expect(p.pillars.hour).toBeNull();
    expect(p.elements.total).toBe(6);
  });
});
