import { MAX_LATEX_CHARS, PDF_SERVICE_TIMEOUT_MS } from '@/constants/limits';
import { ok, err, type Result } from '@/lib/result';

export type GeneratePdfError = {
  message: string;
  status?: number;
  detail?: string;
};

export async function requestPdfBytes(options: {
  baseUrl: string;
  latex: string;
  signal?: AbortSignal;
}): Promise<Result<ArrayBuffer, GeneratePdfError>> {
  const { baseUrl, latex, signal } = options;
  const trimmed = baseUrl.replace(/\/$/, '');
  if (!trimmed) {
    return err({ message: 'PDF service URL is not configured.' });
  }
  if (latex.length > MAX_LATEX_CHARS) {
    return err({ message: 'LaTeX exceeds maximum length.' });
  }

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    PDF_SERVICE_TIMEOUT_MS,
  );
  try {
    const res = await fetch(`${trimmed}/generate-pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ latex, mainFileName: 'main.tex' }),
      signal: signal ?? controller.signal,
    });

    if (res.ok && res.headers.get('content-type')?.includes('application/pdf')) {
      const buf = await res.arrayBuffer();
      return ok(buf);
    }

    let detail: string | undefined;
    try {
      const j = (await res.json()) as { error?: string; log?: string };
      detail = j.log ?? j.error;
    } catch {
      detail = await res.text().catch(() => undefined);
    }
    return err({
      message: `PDF service error (${res.status})`,
      status: res.status,
      detail: detail?.slice(0, 4000),
    });
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      return err({ message: 'PDF request timed out.' });
    }
    const msg = e instanceof Error ? e.message : String(e);
    return err({ message: msg });
  } finally {
    clearTimeout(timeout);
  }
}

export function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}
