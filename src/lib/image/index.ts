/**
 * 그림 생성 호출부. 글 생성(src/lib/llm)과 마찬가지로 설정만 바꿔 교체할 수 있게 한 곳에 모은다.
 *
 * 환경 변수
 * - IMAGE_PROVIDER: 지금은 'openai'만 있다
 * - IMAGE_MODEL: 모델 ID (기본 gpt-image-2.6-flare)
 * - IMAGE_QUALITY: low | medium | high (기본 medium). 높을수록 느리고 비싸다
 * - OPENAI_API_KEY: 서버에서만 읽는다
 */

export interface ImageRequest {
  prompt: string;
  /** 사용자를 알아볼 수 없게 만든 식별값. 오남용 감시용으로 그림 서비스에 함께 보낸다 */
  safetyId?: string;
}

export interface ImageResult {
  bytes: Buffer;
  mimeType: string;
  model: string;
  /** 그림 한 장의 비용(달러). 응답의 토큰 수로 계산한다. 알 수 없으면 null */
  costUsd: number | null;
  durationMs: number;
}

export interface ImageProvider {
  readonly name: string;
  readonly model: string;
  generate(request: ImageRequest): Promise<ImageResult>;
}

export type ImageErrorCode =
  | 'not_configured' | 'auth' | 'quota' | 'model' | 'rate_limit' | 'rejected' | 'unavailable';

export class ImageError extends Error {
  constructor(
    public readonly code: ImageErrorCode,
    message: string,
    /** 그림 서비스가 돌려준 상태와 오류 이름 (예: "429 insufficient_quota"). 원인 파악용 */
    public readonly upstream: string | null = null,
  ) {
    super(message);
    this.name = 'ImageError';
  }
}

export const IMAGE_CONFIG = {
  provider: process.env.IMAGE_PROVIDER ?? 'openai',
  model: process.env.IMAGE_MODEL ?? 'gpt-image-2.6-flare',
  quality: process.env.IMAGE_QUALITY ?? 'medium',
  /** 세로로 긴 초상 (2:3) */
  size: '1024x1536',
  format: 'jpeg' as const,
  compression: 88,
} as const;

/** 100만 토큰당 달러 (2026-12 기준, OpenAI 가격표). 비용 기록용 */
const OPENAI_IMAGE_OUTPUT_PRICE = 30;
const OPENAI_TEXT_INPUT_PRICE = 5;

interface OpenAiImageResponse {
  data?: Array<{ b64_json?: string }>;
  usage?: { output_tokens?: number; input_tokens?: number };
  error?: { message?: string; code?: string; type?: string };
}

function createOpenAiProvider(): ImageProvider {
  return {
    name: 'openai',
    model: IMAGE_CONFIG.model,

    async generate(request: ImageRequest): Promise<ImageResult> {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) throw new ImageError('not_configured', 'OPENAI_API_KEY가 설정되어 있지 않습니다.');

      const started = Date.now();
      let response: Response;
      try {
        response = await fetch('https://api.openai.com/v1/images/generations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model: IMAGE_CONFIG.model,
            prompt: request.prompt,
            n: 1,
            size: IMAGE_CONFIG.size,
            quality: IMAGE_CONFIG.quality,
            output_format: IMAGE_CONFIG.format,
            output_compression: IMAGE_CONFIG.compression,
            moderation: 'auto',
            ...(request.safetyId ? { safety_identifier: request.safetyId } : {}),
          }),
        });
      } catch {
        throw new ImageError('unavailable', '그림 서비스에 연결하지 못했습니다.');
      }

      const body = (await response.json().catch(() => ({}))) as OpenAiImageResponse;
      if (!response.ok) {
        const detail = body.error?.message ?? `HTTP ${response.status}`;
        const name = body.error?.code ?? body.error?.type ?? '';
        const upstream = `${response.status} ${name}`.trim();
        // 키가 틀렸거나, 이 모델을 쓸 권한이 없는 경우 (조직 인증이 필요한 모델 포함)
        if (response.status === 401 || response.status === 403) throw new ImageError('auth', `그림 서비스 인증 실패: ${detail}`, upstream);
        if (response.status === 429) {
          // 결제 수단이나 잔액이 없어도 429로 온다. 잠깐 기다리면 풀리는 한도 초과와 구분한다
          const quota = /quota|billing/i.test(`${name} ${detail}`);
          throw new ImageError(quota ? 'quota' : 'rate_limit', `그림 서비스 한도: ${detail}`, upstream);
        }
        if (response.status === 404 || /model/i.test(name)) throw new ImageError('model', `그림 모델을 쓸 수 없음: ${detail}`, upstream);
        // 내용 심사에 걸렸거나 요청 형식이 맞지 않는 경우
        if (response.status === 400) throw new ImageError('rejected', `그림 서비스가 요청을 받지 않음: ${detail}`, upstream);
        throw new ImageError('unavailable', `그림 서비스 오류: ${detail}`, upstream);
      }

      const b64 = body.data?.[0]?.b64_json;
      if (!b64) throw new ImageError('unavailable', '그림 서비스가 그림을 돌려주지 않았습니다.');

      const usage = body.usage;
      const costUsd = usage?.output_tokens !== undefined
        ? (usage.output_tokens * OPENAI_IMAGE_OUTPUT_PRICE + (usage.input_tokens ?? 0) * OPENAI_TEXT_INPUT_PRICE) / 1_000_000
        : null;

      return {
        bytes: Buffer.from(b64, 'base64'),
        mimeType: `image/${IMAGE_CONFIG.format}`,
        model: IMAGE_CONFIG.model,
        costUsd,
        durationMs: Date.now() - started,
      };
    },
  };
}

/** 설정에 따라 그림 생성 호출부를 만든다. 다른 서비스를 붙이려면 여기에 분기를 추가한다 */
export function getImageProvider(): ImageProvider {
  switch (IMAGE_CONFIG.provider) {
    case 'openai':
      return createOpenAiProvider();
    default:
      throw new ImageError('not_configured', `알 수 없는 IMAGE_PROVIDER: ${IMAGE_CONFIG.provider}`);
  }
}
