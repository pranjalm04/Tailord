import OpenAI from 'openai';
import type { z } from 'zod';
import { ok, err, type Result } from '@/lib/result';

export async function completeJsonWithSchema<T>(options: {
  apiKey: string;
  baseUrl?: string;
  model: string;
  system: string;
  user: string;
  schema: z.ZodType<T>;
  timeoutMs: number;
}): Promise<Result<T, string>> {
  const { apiKey, baseUrl, model, system, user, schema, timeoutMs } = options;
  if (!apiKey.trim()) {
    return err('LLM API key is not set. Open the options page.');
  }

  try {
    const client = new OpenAI({
      apiKey,
      ...(baseUrl?.trim() ? { baseURL: baseUrl.trim().replace(/\/$/, '') } : {}),
      dangerouslyAllowBrowser: true,
      maxRetries: 0,
      timeout: timeoutMs,
      defaultHeaders: {
        'HTTP-Referer': 'https://resume-tailor-extension.local',
        'X-Title': 'Resume Tailor Extension',
      },
    });

    const completion = await client.chat.completions.create({
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
    });

    const raw = completion.choices[0]?.message?.content;
    if (!raw) return err('Empty model response');

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch {
      return err('Model returned non-JSON');
    }

    const check = schema.safeParse(parsedJson);
    if (!check.success) {
      const issue = check.error.issues[0];
      const path = issue?.path?.length ? issue.path.join('.') : '(root)';
      const detail = issue ? `${path}: ${issue.message}` : 'unknown schema mismatch';
      return err(`Model JSON failed validation: ${detail}`);
    }
    return ok(check.data);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return err(msg);
  }
}
