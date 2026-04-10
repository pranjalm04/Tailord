import { z } from 'zod';

const jobDetectionSnapshotSchema = z.object({
  capturedAt: z.string(),
  pageUrl: z.string(),
  isJobDescription: z.boolean(),
  confidence: z.number(),
  reason: z.string(),
});

export const resumeTailorStorageV1Schema = z.object({
  schemaVersion: z.literal(1),
  /** User-provided LLM API key (OpenRouter or OpenAI); empty string if unset. */
  openaiApiKey: z.string(),
  /** LLM API base URL, defaults to OpenRouter. */
  llmBaseUrl: z.string(),
  /** Model ID for chat completions. */
  llmModel: z.string(),
  /** Base URL for PDF service, e.g. http://localhost:8080 (no trailing slash). */
  pdfServiceBaseUrl: z.string(),
  baseResumeText: z.string(),
  baseResumeSourceKind: z.enum(['text', 'latex', 'pdfExtracted']),
  rulesText: z.string(),
  lastTailoredText: z.string().optional(),
  lastLatex: z.string().optional(),
  lastJobDetection: jobDetectionSnapshotSchema.optional(),
  lastScoreJson: z.string().optional(),
});

export type ResumeTailorStorageV1 = z.infer<typeof resumeTailorStorageV1Schema>;

export function defaultResumeTailorStorageV1(): ResumeTailorStorageV1 {
  return {
    schemaVersion: 1,
    openaiApiKey: '',
    llmBaseUrl: 'https://openrouter.ai/api/v1',
    llmModel: 'openai/gpt-4o-mini',
    pdfServiceBaseUrl: 'http://localhost:8080',
    baseResumeText: '',
    baseResumeSourceKind: 'text',
    rulesText: '',
  };
}

/** Parse stored JSON; on failure return defaults (migration hook later). */
export function parseStoredV1(raw: unknown): ResumeTailorStorageV1 {
  const defaults = defaultResumeTailorStorageV1();
  const maybeObject =
    typeof raw === 'object' && raw !== null
      ? ({ ...defaults, ...(raw as Record<string, unknown>) } as unknown)
      : raw;
  const parsed = resumeTailorStorageV1Schema.safeParse(maybeObject);
  if (parsed.success) return parsed.data;
  return defaults;
}
