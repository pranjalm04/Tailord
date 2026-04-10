import type { ResumeTailorStorageV1 } from '@/storage/schema';
import type { JobDetectionOutput } from '@/domain/llmSchemas';
import type { ScoreOutput } from '@/domain/llmSchemas';
import type { TailorOutput } from '@/domain/llmSchemas';
import type { LatexOutput } from '@/domain/llmSchemas';

/** Messages sent from popup/UI to the background service worker. */
export type BackgroundRequest =
  | { type: 'storage.get' }
  | {
      type: 'storage.patch';
      payload: Partial<ResumeTailorStorageV1>;
    }
  | { type: 'page.extract' }
  | { type: 'pipeline.detect' }
  | { type: 'pipeline.score' }
  | { type: 'pipeline.tailor' }
  | { type: 'pipeline.latex' }
  | { type: 'pipeline.pdf' };

export type BackgroundResponseBody =
  | { kind: 'storage'; data: ResumeTailorStorageV1 }
  | { kind: 'page'; text: string; url: string; length: number }
  | { kind: 'detect'; data: JobDetectionOutput }
  | { kind: 'score'; data: ScoreOutput }
  | { kind: 'tailor'; data: TailorOutput }
  | { kind: 'latex'; data: LatexOutput }
  | { kind: 'pdf'; base64: string };

export type BackgroundResponse =
  | { ok: true; body: BackgroundResponseBody }
  | { ok: false; error: string };

/** Content script extraction RPC (background -> tab). */
export type ContentExtractRequest = { type: 'resumeTailor.extract' };

export type ContentExtractResponse =
  | { ok: true; text: string; url: string; length: number }
  | { ok: false; error: string };

export async function sendBackground(
  request: BackgroundRequest,
): Promise<BackgroundResponse> {
  try {
    const raw = await browser.runtime.sendMessage(request);
    return raw as BackgroundResponse;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, error: msg };
  }
}
