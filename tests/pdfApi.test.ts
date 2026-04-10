import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { requestPdfBytes } from '@/services/pdfApi';

describe('requestPdfBytes', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns ArrayBuffer on PDF response', async () => {
    const buf = new Uint8Array([1, 2, 3]).buffer;
    fetchMock.mockResolvedValue({
      ok: true,
      headers: { get: (h: string) => (h === 'content-type' ? 'application/pdf' : null) },
      arrayBuffer: async () => buf,
    });

    const res = await requestPdfBytes({
      baseUrl: 'http://localhost:8080',
      latex: '\\documentclass{article}\\begin{document}x\\end{document}',
    });
    expect(res.ok).toBe(true);
    if (res.ok) expect(new Uint8Array(res.value).length).toBe(3);
  });

  it('rejects empty base URL', async () => {
    const res = await requestPdfBytes({ baseUrl: '', latex: 'x' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.message).toContain('URL');
  });
});
