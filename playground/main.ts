/**
 * 계산 확인 페이지. 사주 모듈을 브라우저에 그대로 실어 결과를 보여 준다.
 * 서비스 화면이 아니라 계산 검증용 도구다.
 */
import {
  ELEMENTS, ELEMENT_KO, SajuInputError, calculateCompatibility, calculateSaju, currentDaeun,
  type BirthInput, type Element, type Pillar, type SajuChart, type SajuConfig,
} from '../src/lib/saju';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const num = (id: string) => Number($<HTMLInputElement>(id).value);
const kv = (rows: Array<[string, string]>) => rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('');

function readPerson(p: 'a' | 'b'): BirthInput {
  const unknown = $<HTMLInputElement>(`${p}-unknown`).checked;
  const calendar = $<HTMLSelectElement>(`${p}-calendar`).value as BirthInput['calendar'];
  return {
    year: num(`${p}-year`), month: num(`${p}-month`), day: num(`${p}-day`),
    hour: unknown ? null : num(`${p}-hour`),
    minute: unknown ? null : num(`${p}-minute`),
    calendar,
    isLeapMonth: calendar === 'lunar' && $<HTMLInputElement>(`${p}-leap`).checked,
    gender: $<HTMLSelectElement>(`${p}-gender`).value as BirthInput['gender'],
  };
}

function readConfig(): Partial<SajuConfig> {
  return {
    dayBoundary: $<HTMLSelectElement>('cfg-boundary').value as SajuConfig['dayBoundary'],
    longitude: Number($<HTMLSelectElement>('cfg-longitude').value),
  };
}

function compute(p: 'a' | 'b'): SajuChart | null {
  const err = $(`${p}-error`);
  try {
    const chart = calculateSaju(readPerson(p), readConfig());
    err.hidden = true;
    return chart;
  } catch (e) {
    err.textContent = e instanceof SajuInputError ? e.message : '계산하지 못했습니다. 입력값을 확인해 주세요.';
    err.hidden = false;
    return null;
  }
}

function pillarCell(label: string, p: Pillar | null, isDay = false): string {
  if (!p) return `<div class="pillar empty"><span class="pos">${label}</span><span>시간 모름</span></div>`;
  return `<div class="pillar${isDay ? ' day' : ''}">
    <span class="pos">${label}</span>
    <span class="god">${isDay ? '일간' : esc(p.stemTenGod)}</span>
    <span class="han el-${p.stem.element}">${p.stem.hanja}</span>
    <span class="ko">${p.stem.ko} · ${ELEMENT_KO[p.stem.element]}</span>
    <span class="han el-${p.branch.element}">${p.branch.hanja}</span>
    <span class="ko">${p.branch.ko} · ${ELEMENT_KO[p.branch.element]}</span>
    <span class="god">${esc(p.branchTenGod)}</span>
  </div>`;
}

const offsetText = (min: number) => `UTC+${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, '0')}`;
const elementNames = (list: Element[]) => list.map((e) => ELEMENT_KO[e]).join(' · ') || '없음';

function renderChart(c: SajuChart) {
  $('pillars').innerHTML =
    pillarCell('시주', c.pillars.hour) + pillarCell('일주', c.pillars.day, true) +
    pillarCell('월주', c.pillars.month) + pillarCell('연주', c.pillars.year);

  const s = c.time.solarDate;
  $('time-info').innerHTML = kv([
    ['일간', `<b>${esc(c.dayMaster.label)}</b> (${c.dayMaster.yang ? '양' : '음'})`],
    ['양력 날짜', `${s.year}년 ${s.month}월 ${s.day}일${c.input.calendar === 'lunar' ? ' (음력에서 변환)' : ''}`],
    ['당시 시계', `${offsetText(c.time.clockOffsetMinutes)}${c.time.dst ? ' · 서머타임' : ''}`],
    ['보정 후 태양시', c.time.solarTime ? esc(c.time.solarTime) : '시간 모름'],
    ['띠', esc(c.pillars.year.branch.animal)],
    ['희귀도', `${c.rarity.grade}등급 · 상위 ${c.rarity.topPercent}% (같은 오행 구성 ${c.rarity.sharePercent}%)`],
  ]);
  const notes = $('notes');
  notes.hidden = c.time.notes.length === 0;
  notes.innerHTML = c.time.notes.map((n) => `<li>${esc(n)}</li>`).join('');

  $('elements').innerHTML = ELEMENTS.map((e) => `
    <div class="bar"><span class="el">${ELEMENT_KO[e]}</span>
      <span class="track"><span class="fill bg-${e}" style="display:block;width:${c.elements.percent[e]}%"></span></span>
      <span class="num">${c.elements.counts[e]}개 · ${c.elements.percent[e]}%</span></div>`).join('');
  $('strength').innerHTML = kv([
    ['신강·신약', `<b>${esc(c.strength.label)}</b> (${c.strength.score}점 / 100)`],
    ['넘치는 기운', elementNames(c.elements.dominant)],
    ['부족한 기운', elementNames(c.elements.lacking)],
    ['이로운 오행', elementNames(c.strength.favorableElements)],
    ['십성 묶음', Object.entries(c.tenGods.groups).map(([k, v]) => `${k} ${v}`).join(' · ')],
  ]);

  const today = new Date();
  const now = currentDaeun(c, today.getFullYear(), today.getMonth() + 1);
  $('daeun-info').innerHTML = kv([
    ['방향', c.daeun.forward ? '순행' : '역행'],
    ['대운수', `${c.daeun.startAgeRounded} (만 ${c.daeun.startAge}세에 시작${c.daeun.approximate ? ', 시간을 몰라 대략값' : ''})`],
  ]);
  $('daeun').innerHTML = `<tr><th>순서</th><th>간지</th><th>십성</th><th>시작 나이</th><th>기간</th></tr>` +
    c.daeun.cycles.map((d) => `<tr class="${now?.order === d.order ? 'now' : ''}">
      <td>${d.order}</td><td class="han">${d.pillar.hanja} <span style="font-family:var(--font-body);font-size:13px">${d.pillar.ko}</span></td>
      <td>${esc(d.pillar.stemTenGod)} · ${esc(d.pillar.branchTenGod)}</td>
      <td>만 ${d.startAge}세</td><td>${d.startYear}.${d.startMonth} ~ ${d.endYear}${now?.order === d.order ? ' · 지금' : ''}</td></tr>`).join('');

  const y = c.yearly;
  $('year-info').innerHTML = kv([
    ['세운', `<span style="font-family:var(--font-hanja)">${y.pillar.hanja}</span> ${y.pillar.ko}년 · ${esc(y.pillar.stemTenGod)} · ${esc(y.pillar.branchTenGod)}`],
  ]);
  const levelText = { push: '힘줄 달', steady: '평이', rest: '쉬어갈 달' } as const;
  $('months').innerHTML = `<tr><th>달</th><th>간지</th><th>기간</th><th>흐름</th><th></th></tr>` +
    y.months.map((m) => {
      const w = Math.abs(m.score) * 50;
      return `<tr><td>${esc(m.label)}</td>
        <td class="han">${m.pillar.hanja} <span style="font-family:var(--font-body);font-size:13px">${m.pillar.ko}</span></td>
        <td>${m.startDate.slice(5).replace('-', '.')} ~ ${m.endDate.slice(5).replace('-', '.')}</td>
        <td><span class="flow"><i class="${m.score >= 0 ? 'pos' : 'neg'}" style="width:${w}%"></i></span> ${m.score > 0 ? '+' : ''}${m.score}</td>
        <td><span class="tag ${m.level}">${levelText[m.level]}</span></td></tr>`;
    }).join('');
}

function renderCompat(a: SajuChart | null, b: SajuChart | null) {
  if (!a || !b) {
    $('compat-score').textContent = '–';
    $('compat-threads').innerHTML = '';
    $('compat-strands').textContent = '';
    $('compat-info').innerHTML = '';
    $('compat-table').innerHTML = '';
    return;
  }
  const r = calculateCompatibility(a, b);
  $('compat-score').textContent = String(r.score);
  $('compat-threads').innerHTML = [1, 2, 3, 4, 5].map((i) => `<i class="${i <= r.strands ? 'on' : ''}"></i>`).join('');
  $('compat-strands').textContent = `붉은 실 ${r.strands}가닥`;
  $('compat-info').innerHTML = kv([
    ['두 일간', `${esc(a.dayMaster.label)} · ${esc(b.dayMaster.label)}`],
    ['가장 좋은 점', esc(r.highlights.best ?? '없음')],
    ['조심할 점', esc(r.highlights.caution ?? '없음')],
  ]);
  const pts = (n: number) => `<span class="${n > 0 ? 'plus' : n < 0 ? 'minus' : ''}">${n > 0 ? '+' : ''}${n}</span>`;
  const posKo = { year: '연지', month: '월지', day: '일지', hour: '시지' } as const;
  const rows: string[] = [];
  rows.push(`<tr><td>일간 ${r.dayStem.a} · ${r.dayStem.b}</td><td>${esc(r.dayStem.types.join(' · ') || '관계 없음')}</td><td>${pts(r.dayStem.points)}</td></tr>`);
  for (const br of r.branches) {
    rows.push(`<tr><td>${posKo[br.position]} ${br.a} · ${br.b}</td><td>${esc(br.types.join(' · ') || '관계 없음')}</td><td>${pts(br.points)}</td></tr>`);
  }
  for (const cp of r.complements) {
    const who = cp.to === 'a' ? '상대 → 나' : '나 → 상대';
    const what = cp.reason === 'fills-lacking' ? `없는 ${ELEMENT_KO[cp.element]} 기운을 채워 줌` : `일간의 ${ELEMENT_KO[cp.element]} 기운이 이로움`;
    rows.push(`<tr><td>보완 (${who})</td><td>${what}</td><td>${pts(cp.points)}</td></tr>`);
  }
  rows.push(`<tr><td><b>합계</b></td><td></td><td><b>${pts(r.rawPoints)}</b></td></tr>`);
  $('compat-table').innerHTML = `<tr><th>항목</th><th>관계</th><th>점수</th></tr>` + rows.join('');
}

function syncControls(p: 'a' | 'b') {
  const lunar = $<HTMLSelectElement>(`${p}-calendar`).value === 'lunar';
  const leap = $<HTMLInputElement>(`${p}-leap`);
  leap.disabled = !lunar;
  if (!lunar) leap.checked = false;
  const unknown = $<HTMLInputElement>(`${p}-unknown`).checked;
  $<HTMLInputElement>(`${p}-hour`).disabled = unknown;
  $<HTMLInputElement>(`${p}-minute`).disabled = unknown;
}

function update() {
  syncControls('a');
  syncControls('b');
  const a = compute('a');
  const b = compute('b');
  if (a) renderChart(a);
  renderCompat(a, b);
}

document.querySelectorAll('input, select').forEach((el) => {
  el.addEventListener('input', () => {
    if (el.id.startsWith('a-')) $('example-badge').hidden = true;
    update();
  });
});
update();
