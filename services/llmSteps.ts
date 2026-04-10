import { MAX_PAGE_TEXT_CHARS, OPENAI_TIMEOUT_MS } from '@/constants/limits';
import { err, ok, type Result } from '@/lib/result';
import { normalizeLatexSource } from '@/lib/normalizeLatex';
import { completeJsonWithSchema } from '@/services/openaiClient';
import {
  jobDetectionOutputSchema,
  scoreOutputSchema,
  tailorOutputSchema,
  latexOutputSchema,
  type JobDetectionOutput,
  type ScoreOutput,
  type TailorOutput,
  type LatexOutput,
} from '@/domain/llmSchemas';
import { DETECT_SYSTEM, buildDetectUser } from '@/prompts/detect';
import { SCORE_SYSTEM, buildScoreUser } from '@/prompts/score';
import { TAILOR_SYSTEM, buildTailorUser } from '@/prompts/tailor';
import { LATEX_SYSTEM, buildLatexUser } from '@/prompts/latex';

type LlmConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
};

export function capPageText(text: string): { text: string; truncated: boolean } {
  if (text.length <= MAX_PAGE_TEXT_CHARS) {
    return { text, truncated: false };
  }
  return { text: text.slice(0, MAX_PAGE_TEXT_CHARS), truncated: true };
}

export async function llmDetectJob(
  llm: LlmConfig,
  pageText: string,
): Promise<Result<JobDetectionOutput, string>> {
  const capped = capPageText(pageText);
  return completeJsonWithSchema({
    apiKey: llm.apiKey,
    baseUrl: llm.baseUrl,
    model: llm.model,
    system: DETECT_SYSTEM,
    user: buildDetectUser(capped.text),
    schema: jobDetectionOutputSchema,
    timeoutMs: OPENAI_TIMEOUT_MS,
  });
}

export async function llmScore(
  llm: LlmConfig,
  input: { resumeText: string; jobPageText: string; rulesText: string },
): Promise<Result<ScoreOutput, string>> {
  const job = capPageText(input.jobPageText);
  return completeJsonWithSchema({
    apiKey: llm.apiKey,
    baseUrl: llm.baseUrl,
    model: llm.model,
    system: SCORE_SYSTEM,
    user: buildScoreUser({
      resumeText: input.resumeText,
      jobPageText: job.text,
      rulesText: input.rulesText,
    }),
    schema: scoreOutputSchema,
    timeoutMs: OPENAI_TIMEOUT_MS,
  });
}

export async function llmTailor(
  llm: LlmConfig,
  input: {
    resumeText: string;
    jobPageText: string;
    rulesText: string;
    scoreHints: string;
  },
): Promise<Result<TailorOutput, string>> {
  const job = capPageText(input.jobPageText);
  return completeJsonWithSchema({
    apiKey: llm.apiKey,
    baseUrl: llm.baseUrl,
    model: llm.model,
    system: TAILOR_SYSTEM,
    user: buildTailorUser({
      resumeText: input.resumeText,
      jobPageText: job.text,
      rulesText: input.rulesText,
      scoreHints: input.scoreHints,
    }),
    schema: tailorOutputSchema,
    timeoutMs: OPENAI_TIMEOUT_MS,
  });
}

export async function llmLatex(
  llm: LlmConfig,
  input: { tailoredResumeText: string; rulesText: string },
): Promise<Result<LatexOutput, string>> {
  if (!input.tailoredResumeText.trim()) {
    return err('Nothing to typeset. Run Tailor first.');
  }
  const latexResult = await completeJsonWithSchema({
    apiKey: llm.apiKey,
    baseUrl: llm.baseUrl,
    model: llm.model,
    system: LATEX_SYSTEM,
    user: buildLatexUser(input),
    schema: latexOutputSchema,
    timeoutMs: OPENAI_TIMEOUT_MS,
  });
  if (!latexResult.ok) return latexResult;
  return ok({
    latex: normalizeLatexSource(latexResult.value.latex),
  });
}
