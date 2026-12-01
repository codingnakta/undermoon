/**
 * 모델 호출부의 공통 형식. 어느 회사 모델을 쓰든 이 인터페이스만 맞추면 교체할 수 있다.
 */
import type { z } from 'zod';

export interface LlmUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export interface StructuredRequest<T> {
  /** 모든 사용자·모든 챕터에 공통인 지시 (페르소나, 표현 규칙) */
  system: string;
  /** 한 사용자의 모든 챕터에 공통인 자료 (계산된 사주 데이터). 캐시 대상 */
  context: string;
  /** 이번 호출에만 해당하는 지시 (챕터별 지시) */
  instruction: string;
  /** 출력 형식 */
  schema: z.ZodType<T>;
  maxTokens?: number;
}

export interface StructuredResult<T> {
  data: T;
  usage: LlmUsage;
  /** 실제로 응답한 모델 */
  model: string;
  durationMs: number;
}

export interface LlmProvider {
  readonly name: string;
  readonly model: string;
  generateStructured<T>(request: StructuredRequest<T>): Promise<StructuredResult<T>>;
}

export type LlmErrorCode = 'not_configured' | 'auth' | 'rate_limit' | 'refused' | 'truncated' | 'invalid_output' | 'unavailable';

export class LlmError extends Error {
  constructor(public readonly code: LlmErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'LlmError';
  }
}
