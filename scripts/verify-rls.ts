/**
 * 접근 제한 검증. 실제 Supabase 프로젝트에 익명 계정 두 개를 만들어
 * "다른 사용자의 데이터를 읽거나 쓸 수 없는지"를 직접 시도해 본다.
 *
 * 실행: npx tsx scripts/verify-rls.ts
 *  - 공개 키만으로 대부분 확인한다.
 *  - SUPABASE_SECRET_KEY가 있으면 서버만 쓰는 테이블에 시험용 행을 넣어 읽기 차단까지 확인하고,
 *    끝난 뒤 시험용 계정을 지운다. 없으면 그 항목은 "건너뜀"으로 표시한다.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../src/config/supabase';

type Outcome = 'pass' | 'FAIL' | 'skip';
const results: Array<{ name: string; outcome: Outcome; detail?: string }> = [];
const record = (name: string, ok: boolean, detail?: string) =>
  results.push({ name, outcome: ok ? 'pass' : 'FAIL', detail: ok ? undefined : detail });
const skip = (name: string, detail: string) => results.push({ name, outcome: 'skip', detail });

const newClient = () =>
  createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

async function anonymousUser(label: string): Promise<{ client: SupabaseClient; id: string }> {
  const client = newClient();
  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.user) throw new Error(`익명 로그인 실패(${label}): ${error?.message ?? '사용자 없음'}`);
  return { client, id: data.user.id };
}

const birthRow = (userId: string, year: number) => ({
  user_id: userId, calendar: 'solar', year, month: 9, day: 21, is_leap_month: false, hour: 7, minute: 40, gender: 'female',
});

const secret = process.env.SUPABASE_SECRET_KEY;
const admin = secret
  ? createClient(SUPABASE_URL, secret, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

const a = await anonymousUser('A');
const b = await anonymousUser('B');
const guest = newClient(); // 로그인하지 않은 방문자

try {
  // --- A가 자기 정보를 넣는다 -------------------------------------------------
  const insertOwn = await a.client.from('birth_info').insert(birthRow(a.id, 1997));
  record('A는 자기 생년월일시를 넣을 수 있다', !insertOwn.error, insertOwn.error?.message);
  const profileOwn = await a.client.from('profiles').insert({ id: a.id, nickname: '검증A' });
  record('A는 자기 프로필을 만들 수 있다', !profileOwn.error, profileOwn.error?.message);

  const readOwn = await a.client.from('birth_info').select('year').eq('user_id', a.id);
  record('A는 자기 생년월일시를 읽을 수 있다', readOwn.data?.length === 1 && readOwn.data[0]!.year === 1997, JSON.stringify(readOwn));

  // --- B가 A의 정보를 읽으려 한다 ---------------------------------------------
  const readOther = await b.client.from('birth_info').select('*').eq('user_id', a.id);
  record('B는 A의 생년월일시를 읽을 수 없다 (user_id 지정)', !readOther.error && readOther.data?.length === 0, JSON.stringify(readOther.data));
  const readAll = await b.client.from('birth_info').select('*');
  record('B가 전체를 조회해도 A의 행이 나오지 않는다', (readAll.data ?? []).every((r) => r.user_id === b.id), JSON.stringify(readAll.data));
  const readProfile = await b.client.from('profiles').select('*').eq('id', a.id);
  record('B는 A의 프로필을 읽을 수 없다', readProfile.data?.length === 0, JSON.stringify(readProfile.data));

  // --- B가 A의 정보를 바꾸려 한다 ---------------------------------------------
  const updateOther = await b.client.from('birth_info').update({ year: 1900 }).eq('user_id', a.id).select();
  record('B는 A의 생년월일시를 고칠 수 없다', Boolean(updateOther.error) || updateOther.data?.length === 0, JSON.stringify(updateOther.data));
  const deleteOther = await b.client.from('birth_info').delete().eq('user_id', a.id).select();
  record('B는 A의 생년월일시를 지울 수 없다', Boolean(deleteOther.error) || deleteOther.data?.length === 0, JSON.stringify(deleteOther.data));
  const insertAsOther = await b.client.from('birth_info').insert(birthRow(a.id, 1990));
  record('B는 A의 이름으로 생년월일시를 넣을 수 없다', Boolean(insertAsOther.error), '삽입이 허용됨');
  const profileAsOther = await b.client.from('profiles').update({ nickname: '바뀜' }).eq('id', a.id).select();
  record('B는 A의 프로필을 고칠 수 없다', Boolean(profileAsOther.error) || profileAsOther.data?.length === 0, JSON.stringify(profileAsOther.data));

  // --- 본인도 한 번 넣은 생년월일시는 바꿀 수 없다 ----------------------------
  const updateOwn = await a.client.from('birth_info').update({ year: 1998 }).eq('user_id', a.id).select();
  record('A도 자기 생년월일시를 고칠 수 없다', Boolean(updateOwn.error) || updateOwn.data?.length === 0, JSON.stringify(updateOwn.data));
  const deleteOwn = await a.client.from('birth_info').delete().eq('user_id', a.id).select();
  record('A도 자기 생년월일시를 지울 수 없다', Boolean(deleteOwn.error) || deleteOwn.data?.length === 0, JSON.stringify(deleteOwn.data));
  const insertTwice = await a.client.from('birth_info').insert(birthRow(a.id, 1999));
  record('A는 생년월일시를 두 번 넣을 수 없다', Boolean(insertTwice.error), '두 번째 삽입이 허용됨');
  const stillSame = await a.client.from('birth_info').select('year').eq('user_id', a.id).single();
  record('위 시도들 뒤에도 A의 생년월일시는 그대로다', stillSame.data?.year === 1997, JSON.stringify(stillSame.data));

  // --- 로그인하지 않은 방문자 --------------------------------------------------
  for (const table of ['birth_info', 'profiles', 'saju_charts', 'reports', 'report_chapters', 'payments']) {
    const r = await guest.from(table).select('*').limit(5);
    record(`로그인하지 않으면 ${table}을 읽을 수 없다`, Boolean(r.error) || r.data?.length === 0, JSON.stringify(r.data));
  }
  const guestInsert = await guest.from('birth_info').insert(birthRow(a.id, 1980));
  record('로그인하지 않으면 생년월일시를 넣을 수 없다', Boolean(guestInsert.error), '삽입이 허용됨');

  // --- 서버만 쓰는 테이블: 사용자는 쓸 수 없다 --------------------------------
  const fakeChart = await a.client.from('saju_charts').insert({ user_id: a.id, chart: {}, day_master: 'gap-mok', engine_version: 'x' });
  record('사용자는 사주 계산 결과를 직접 쓸 수 없다', Boolean(fakeChart.error), '삽입이 허용됨');
  const fakeReport = await a.client.from('reports').insert({ user_id: a.id });
  record('사용자는 리포트를 직접 만들 수 없다', Boolean(fakeReport.error), '삽입이 허용됨');
  const fakePayment = await a.client.from('payments').insert({ user_id: a.id, amount: 0, status: 'paid', provider: 'fake' });
  record('사용자는 결제 기록을 직접 만들 수 없다', Boolean(fakePayment.error), '삽입이 허용됨');
  const fakeChapter = await a.client
    .from('report_chapters')
    .insert({ report_id: '00000000-0000-0000-0000-000000000000', chapter_no: 2, content: {}, is_free: true });
  record('사용자는 챕터를 직접 쓸 수 없다', Boolean(fakeChapter.error), '삽입이 허용됨');

  // --- 서버가 넣은 행: 남의 것과 결제 전 유료 챕터 ----------------------------
  if (!admin) {
    for (const name of [
      'B는 A의 사주 계산 결과를 읽을 수 없다',
      'B는 A의 리포트와 챕터를 읽을 수 없다',
      'A는 결제 전에 자기 유료 챕터를 읽을 수 없다',
      'A는 결제 뒤에 자기 유료 챕터를 읽을 수 있다',
    ]) skip(name, 'SUPABASE_SECRET_KEY가 없어 시험용 행을 넣지 못함');
  } else {
    await admin.from('saju_charts').insert({ user_id: a.id, chart: { secret: 'A의 사주' }, day_master: 'byeong-hwa', engine_version: 'test' });
    const report = await admin.from('reports').insert({ user_id: a.id, questions: ['비밀 질문'] }).select('id').single();
    const reportId = report.data!.id as string;
    await admin.from('report_chapters').insert([
      { report_id: reportId, chapter_no: 0, content: { t: '무료' }, is_free: true },
      { report_id: reportId, chapter_no: 2, content: { t: '유료' }, is_free: false },
    ]);

    const chartOther = await b.client.from('saju_charts').select('*').eq('user_id', a.id);
    record('B는 A의 사주 계산 결과를 읽을 수 없다', chartOther.data?.length === 0, JSON.stringify(chartOther.data));
    const reportOther = await b.client.from('reports').select('*').eq('user_id', a.id);
    const chapterOther = await b.client.from('report_chapters').select('*').eq('report_id', reportId);
    record('B는 A의 리포트와 챕터를 읽을 수 없다', reportOther.data?.length === 0 && chapterOther.data?.length === 0,
      JSON.stringify([reportOther.data, chapterOther.data]));

    const ownChart = await a.client.from('saju_charts').select('day_master').eq('user_id', a.id);
    record('A는 자기 사주 계산 결과를 읽을 수 있다', ownChart.data?.length === 1, JSON.stringify(ownChart.data));
    const beforePay = await a.client.from('report_chapters').select('chapter_no').eq('report_id', reportId).order('chapter_no');
    record('A는 결제 전에 자기 유료 챕터를 읽을 수 없다', JSON.stringify(beforePay.data?.map((c) => c.chapter_no)) === '[0]',
      JSON.stringify(beforePay.data));

    await admin.from('payments').insert({ user_id: a.id, amount: 0, status: 'paid', provider: 'test' });
    const afterPay = await a.client.from('report_chapters').select('chapter_no').eq('report_id', reportId).order('chapter_no');
    record('A는 결제 뒤에 자기 유료 챕터를 읽을 수 있다', JSON.stringify(afterPay.data?.map((c) => c.chapter_no)) === '[0,2]',
      JSON.stringify(afterPay.data));
    const bAfterPay = await b.client.from('report_chapters').select('chapter_no').eq('report_id', reportId);
    record('A가 결제해도 B는 A의 챕터를 읽을 수 없다', bAfterPay.data?.length === 0, JSON.stringify(bAfterPay.data));
    const paymentOther = await b.client.from('payments').select('*').eq('user_id', a.id);
    record('B는 A의 결제 기록을 읽을 수 없다', paymentOther.data?.length === 0, JSON.stringify(paymentOther.data));
  }
} finally {
  // 시험용 계정 정리 (비밀 키가 있을 때만 가능. 없으면 7일 뒤 자동 삭제에 맡긴다)
  if (admin) {
    await admin.auth.admin.deleteUser(a.id);
    await admin.auth.admin.deleteUser(b.id);
  }
}

const width = Math.max(...results.map((r) => r.name.length));
for (const r of results) {
  console.log(`${r.outcome.padEnd(4)}  ${r.name.padEnd(width)}${r.detail ? `  ← ${r.detail}` : ''}`);
}
const count = (o: Outcome) => results.filter((r) => r.outcome === o).length;
console.log(`\n통과 ${count('pass')} / 실패 ${count('FAIL')} / 건너뜀 ${count('skip')}`);
if (count('FAIL') > 0) process.exit(1);
