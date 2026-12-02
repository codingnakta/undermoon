/**
 * 공유 카드(1080x1920, 인스타그램 스토리 규격)를 서버에서 합성한다.
 *
 * 준비된 틀 그림 위에 글자와 일간 문양을 얹는다. 틀과 문양은 그대로 놓기만 하고 변형하지 않는다.
 * 카드에는 별명과 일간, 점수, 한 줄 평만 들어간다. 생년월일이나 실명은 넣지 않는다.
 *
 * 글자를 놓는 자리는 틀 그림에서 잰 값이다 (원의 중심과 반지름, 실과 구름무늬가 지나가지 않는 빈 곳).
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import type { CSSProperties, ReactElement } from 'react';
import { josa } from '@/lib/josa';
import { fitText, type FittedText } from './fit';

export const CARD_SIZE = { width: 1080, height: 1920 } as const;

const COLOR = { moon: '#efeae0', brass: '#d9b876', mist: '#c4c0b6', thread: '#d0463a', dim: 'rgba(239,234,224,0.22)' };

/** 틀 그림에서 잰 자리 (px) */
export const SOLO_LAYOUT = {
  title: { left: 220, top: 150, width: 640, height: 280 },
  emblem: { cx: 528, cy: 869, size: 520 },
  line: { left: 140, top: 1456, width: 800, height: 236 },
  url: { top: 1712 },
} as const;

export const PAIR_LAYOUT = {
  title: { left: 140, top: 128, width: 700, height: 224 },
  first: { cx: 253, cy: 572, size: 216 },
  second: { cx: 803, cy: 1310, size: 216 },
  score: { left: 70, top: 862, width: 450, height: 316 },
  line: { left: 150, top: 1528, width: 740, height: 172 },
  url: { top: 1712 },
} as const;

/** 한 줄 평을 칸에 맞추는 기준. 테스트가 같은 값을 쓴다 */
export const SOLO_LINE_FIT = { maxWidth: SOLO_LAYOUT.line.width, maxHeight: SOLO_LAYOUT.line.height, maxLines: 3, sizes: [58, 52, 46, 40, 36] };
export const PAIR_LINE_FIT = { maxWidth: PAIR_LAYOUT.line.width, maxHeight: PAIR_LAYOUT.line.height, maxLines: 3, sizes: [46, 42, 38, 34, 31] };
export const NICKNAME_FIT = { maxWidth: SOLO_LAYOUT.title.width, maxHeight: 60, maxLines: 1, sizes: [44, 38, 32] };

/** 궁합 카드의 제목: 두 별명. 한 줄에 안 들어가면 두 줄로 나눈다 */
export function fitPairTitle(first: string, second: string): FittedText {
  const width = PAIR_LAYOUT.title.width;
  const oneLine = fitText(`${first} · ${second}`, { maxWidth: width, maxHeight: 110, maxLines: 1, sizes: [84, 74, 64] });
  if (oneLine.complete) return oneLine;
  // 별명 하나가 한 줄을 넘지 않도록 줄마다 따로 맞춘다
  for (const fontSize of [58, 52, 46, 40]) {
    const lines = [`${first} ·`, second];
    if (lines.every((line) => fitText(line, { maxWidth: width, maxHeight: fontSize * 1.3, maxLines: 1, sizes: [fontSize] }).complete)) {
      return { fontSize, lineHeight: 1.25, lines, complete: true };
    }
  }
  return fitText(`${first} · ${second}`, { maxWidth: width, maxHeight: 150, maxLines: 2, sizes: [40], lineHeight: 1.25 });
}

// --- 글꼴과 그림 --------------------------------------------------------------

const ROOT = process.cwd();
const fontPath = (name: string) => join(ROOT, 'src', 'assets', 'fonts', name);
const assetPath = (...parts: string[]) => join(ROOT, 'public', 'assets', ...parts);

type Fonts = NonNullable<ConstructorParameters<typeof ImageResponse>[1]>['fonts'];
let fonts: Promise<Fonts> | null = null;

/** 제목용 글꼴(송명)과, 송명에 없는 글자를 메우는 글꼴(고운바탕). 한 번 읽어 계속 쓴다 */
function loadFonts(): Promise<Fonts> {
  fonts ??= Promise.all([readFile(fontPath('SongMyung-Regular.ttf')), readFile(fontPath('GowunBatang-Regular.ttf'))]).then(
    ([songMyung, gowunBatang]) => [
      { name: 'Song Myung', data: songMyung.buffer.slice(songMyung.byteOffset, songMyung.byteOffset + songMyung.byteLength) as ArrayBuffer, weight: 400 as const, style: 'normal' as const },
      { name: 'Gowun Batang', data: gowunBatang.buffer.slice(gowunBatang.byteOffset, gowunBatang.byteOffset + gowunBatang.byteLength) as ArrayBuffer, weight: 400 as const, style: 'normal' as const },
    ],
  );
  return fonts;
}

const images = new Map<string, Promise<string>>();
function dataUri(path: string): Promise<string> {
  let cached = images.get(path);
  if (!cached) {
    cached = readFile(path).then((bytes) => `data:image/png;base64,${bytes.toString('base64')}`);
    images.set(path, cached);
  }
  return cached;
}

const DAY_MASTER_KEY = /^[a-z]+-[a-z]+$/;
const emblem = (key: string) => {
  if (!DAY_MASTER_KEY.test(key)) throw new Error(`알 수 없는 일간: ${key}`);
  return dataUri(assetPath('ilgan', `${key}.png`));
};

// --- 공통 조각 ----------------------------------------------------------------

const FONT_FAMILY = '"Song Myung", "Gowun Batang"';

function Lines({ fitted, color, style }: { fitted: FittedText; color: string; style?: CSSProperties }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', ...style }}>
      {fitted.lines.map((line, i) => (
        <div
          key={i}
          style={{ display: 'flex', fontSize: fitted.fontSize, lineHeight: fitted.lineHeight, color, whiteSpace: 'nowrap' }}
        >
          {line}
        </div>
      ))}
    </div>
  );
}

function Emblem({ src, at }: { src: string; at: { cx: number; cy: number; size: number } }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    <img
      src={src}
      width={at.size}
      height={at.size}
      style={{ position: 'absolute', left: at.cx - at.size / 2, top: at.cy - at.size / 2 }}
    />
  );
}

function Frame({ background, host, urlTop, children }: { background: string; host: string; urlTop: number; children: ReactElement[] }) {
  return (
    <div style={{ display: 'flex', position: 'relative', width: CARD_SIZE.width, height: CARD_SIZE.height, fontFamily: FONT_FAMILY }}>
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
      <img src={background} width={CARD_SIZE.width} height={CARD_SIZE.height} style={{ position: 'absolute', left: 0, top: 0 }} />
      {children}
      <div
        style={{
          display: 'flex', position: 'absolute', left: 0, top: urlTop, width: CARD_SIZE.width, justifyContent: 'center',
          fontSize: 29, letterSpacing: 2, color: COLOR.mist,
        }}
      >
        {`월하사주 · ${host}`}
      </div>
    </div>
  );
}

const box = (at: { left: number; top: number; width: number; height: number }): CSSProperties => ({
  display: 'flex', position: 'absolute', left: at.left, top: at.top, width: at.width, height: at.height,
  flexDirection: 'column', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
});

/** 다른 사람의 카드가 주소 하나에 남지 않도록 저장해 두지 않는다 */
const responseOptions = async (filename: string) => ({
  ...CARD_SIZE,
  fonts: await loadFonts(),
  headers: { 'Cache-Control': 'private, no-store', 'Content-Disposition': `inline; filename="${filename}"` },
});

// --- 개인용 -------------------------------------------------------------------

export interface SoloCardData {
  nickname: string;
  dayMasterKey: string;
  /** 예: 병화 */
  dayMasterLabel: string;
  /** 한 줄 평 */
  oneLiner: string;
  /** 카드 아래에 작게 적는 서비스 주소 */
  host: string;
}

export async function renderSoloCard(data: SoloCardData): Promise<ImageResponse> {
  const [background, mark] = await Promise.all([dataUri(assetPath('frame', 'share-solo.png')), emblem(data.dayMasterKey)]);
  const nickname = fitText(data.nickname, NICKNAME_FIT);
  const line = fitText(data.oneLiner, SOLO_LINE_FIT);

  return new ImageResponse(
    (
      <Frame background={background} host={data.host} urlTop={SOLO_LAYOUT.url.top}>
        <div key="title" style={box(SOLO_LAYOUT.title)}>
          <Lines fitted={nickname} color={COLOR.brass} />
          <div style={{ display: 'flex', fontSize: 124, lineHeight: 1.2, color: COLOR.moon, whiteSpace: 'nowrap' }}>
            {`나는 ${data.dayMasterLabel}`}
          </div>
        </div>
        <Emblem key="emblem" src={mark} at={SOLO_LAYOUT.emblem} />
        <div key="line" style={box(SOLO_LAYOUT.line)}>
          <Lines fitted={line} color={COLOR.moon} />
        </div>
      </Frame>
    ),
    await responseOptions('wolha-saju.png'),
  );
}

// --- 궁합용 -------------------------------------------------------------------

export interface PairCardPerson {
  nickname: string;
  dayMasterKey: string;
  dayMasterLabel: string;
}

export interface PairCardData {
  /** 왼쪽 위 원 */
  first: PairCardPerson;
  /** 오른쪽 아래 원 */
  second: PairCardPerson;
  score: number;
  strands: number;
  oneLiner: string;
  host: string;
}

export async function renderPairCard(data: PairCardData): Promise<ImageResponse> {
  const [background, firstMark, secondMark] = await Promise.all([
    dataUri(assetPath('frame', 'share-pair.png')), emblem(data.first.dayMasterKey), emblem(data.second.dayMasterKey),
  ]);
  const title = fitPairTitle(data.first.nickname, data.second.nickname);
  const line = fitText(data.oneLiner, PAIR_LINE_FIT);
  const score = Math.max(0, Math.min(100, Math.round(data.score)));
  const strands = Math.max(1, Math.min(5, Math.round(data.strands)));

  return new ImageResponse(
    (
      <Frame background={background} host={data.host} urlTop={PAIR_LAYOUT.url.top}>
        <div key="title" style={box(PAIR_LAYOUT.title)}>
          <Lines fitted={title} color={COLOR.moon} />
          <div style={{ display: 'flex', marginTop: 10, fontSize: 34, color: COLOR.brass, whiteSpace: 'nowrap' }}>
            {`${josa(data.first.dayMasterLabel, '와/과')} ${data.second.dayMasterLabel}의 붉은 실`}
          </div>
        </div>
        <Emblem key="first" src={firstMark} at={PAIR_LAYOUT.first} />
        <Emblem key="second" src={secondMark} at={PAIR_LAYOUT.second} />
        <div key="score" style={box(PAIR_LAYOUT.score)}>
          <div style={{ display: 'flex', alignItems: 'baseline', color: COLOR.moon }}>
            <div style={{ display: 'flex', fontSize: 176, lineHeight: 1 }}>{String(score)}</div>
            <div style={{ display: 'flex', marginLeft: 10, fontSize: 50, color: COLOR.mist }}>점</div>
          </div>
          <div style={{ display: 'flex', marginTop: 22 }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                style={{ display: 'flex', width: 54, height: 8, borderRadius: 4, marginLeft: i === 1 ? 0 : 12, backgroundColor: i <= strands ? COLOR.thread : COLOR.dim }}
              />
            ))}
          </div>
          <div style={{ display: 'flex', marginTop: 18, fontSize: 34, color: COLOR.mist }}>{`붉은 실 ${strands}가닥`}</div>
        </div>
        <div key="line" style={box(PAIR_LAYOUT.line)}>
          <Lines fitted={line} color={COLOR.moon} />
        </div>
      </Frame>
    ),
    await responseOptions('wolha-thread.png'),
  );
}
