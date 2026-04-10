import type {
  BackgroundRequest,
  BackgroundResponse,
  ContentExtractRequest,
  ContentExtractResponse,
} from '@/lib/messaging';
import { loadStorage, patchStorage } from '@/storage/store';
import {
  llmDetectJob,
  llmLatex,
  llmScore,
  llmTailor,
} from '@/services/llmSteps';
import { requestPdfBytes, arrayBufferToBase64 } from '@/services/pdfApi';

async function extractActiveTab(): Promise<
  { ok: true; text: string; url: string; length: number } | { ok: false; error: string }
> {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (tab?.id == null) {
    return { ok: false, error: 'No active tab.' };
  }
  const url = tab.url ?? '';
  if (
    url.startsWith('chrome://') ||
    url.startsWith('chrome-extension://') ||
    url.startsWith('edge://') ||
    url.startsWith('about:') ||
    url.startsWith('devtools:')
  ) {
    return { ok: false, error: 'Cannot extract on this page type.' };
  }

  try {
    const msg: ContentExtractRequest = { type: 'resumeTailor.extract' };
    const resp = (await browser.tabs.sendMessage(
      tab.id,
      msg,
    )) as ContentExtractResponse;
    if (resp?.ok) {
      return {
        ok: true,
        text: resp.text,
        url: resp.url,
        length: resp.length,
      };
    }
    return {
      ok: false,
      error: resp?.ok === false ? resp.error : 'Unknown extractor error',
    };
  } catch {
    return {
      ok: false,
      error:
        'Could not extract page. Use an http(s) page and try refreshing the tab.',
    };
  }
}

async function handleMessage(
  request: BackgroundRequest,
): Promise<BackgroundResponse> {
  switch (request.type) {
    case 'storage.get': {
      const data = await loadStorage();
      return { ok: true, body: { kind: 'storage', data } };
    }
    case 'storage.patch': {
      const data = await patchStorage(request.payload);
      return { ok: true, body: { kind: 'storage', data } };
    }
    case 'page.extract': {
      const ex = await extractActiveTab();
      if (!ex.ok) return { ok: false, error: ex.error };
      return {
        ok: true,
        body: {
          kind: 'page',
          text: ex.text,
          url: ex.url,
          length: ex.length,
        },
      };
    }
    case 'pipeline.detect': {
      const storage = await loadStorage();
      const ex = await extractActiveTab();
      if (!ex.ok) return { ok: false, error: ex.error };
      const det = await llmDetectJob(
        {
          apiKey: storage.openaiApiKey,
          baseUrl: storage.llmBaseUrl,
          model: storage.llmModel,
        },
        ex.text,
      );
      if (!det.ok) return { ok: false, error: det.error };
      await patchStorage({
        lastJobDetection: {
          capturedAt: new Date().toISOString(),
          pageUrl: ex.url,
          isJobDescription: det.value.isJobDescription,
          confidence: det.value.confidence,
          reason: det.value.reason,
        },
      });
      return { ok: true, body: { kind: 'detect', data: det.value } };
    }
    case 'pipeline.score': {
      const storage = await loadStorage();
      if (!storage.baseResumeText.trim()) {
        return { ok: false, error: 'Set a base resume in the popup first.' };
      }
      const ex = await extractActiveTab();
      if (!ex.ok) return { ok: false, error: ex.error };
      const scored = await llmScore(
        {
          apiKey: storage.openaiApiKey,
          baseUrl: storage.llmBaseUrl,
          model: storage.llmModel,
        },
        {
          resumeText: storage.baseResumeText,
          jobPageText: ex.text,
          rulesText: storage.rulesText,
        },
      );
      if (!scored.ok) return { ok: false, error: scored.error };
      await patchStorage({
        lastScoreJson: JSON.stringify(scored.value),
      });
      return { ok: true, body: { kind: 'score', data: scored.value } };
    }
    case 'pipeline.tailor': {
      const storage = await loadStorage();
      if (!storage.baseResumeText.trim()) {
        return { ok: false, error: 'Set a base resume in the popup first.' };
      }
      const ex = await extractActiveTab();
      if (!ex.ok) return { ok: false, error: ex.error };
      const scoreHints = storage.lastScoreJson ?? '';
      const tailored = await llmTailor(
        {
          apiKey: storage.openaiApiKey,
          baseUrl: storage.llmBaseUrl,
          model: storage.llmModel,
        },
        {
          resumeText: storage.baseResumeText,
          jobPageText: ex.text,
          rulesText: storage.rulesText,
          scoreHints,
        },
      );
      if (!tailored.ok) return { ok: false, error: tailored.error };
      await patchStorage({
        lastTailoredText: tailored.value.tailoredResumeText,
      });
      return { ok: true, body: { kind: 'tailor', data: tailored.value } };
    }
    case 'pipeline.latex': {
      const storage = await loadStorage();
      const tailored = storage.lastTailoredText ?? '';
      const latexRes = await llmLatex(
        {
          apiKey: storage.openaiApiKey,
          baseUrl: storage.llmBaseUrl,
          model: storage.llmModel,
        },
        {
          tailoredResumeText: tailored,
          rulesText: storage.rulesText,
        },
      );
      if (!latexRes.ok) return { ok: false, error: latexRes.error };
      await patchStorage({ lastLatex: latexRes.value.latex });
      return { ok: true, body: { kind: 'latex', data: latexRes.value } };
    }
    case 'pipeline.pdf': {
      const storage = await loadStorage();
      const latex = storage.lastLatex ?? '';
      if (!latex.trim()) {
        return { ok: false, error: 'Generate LaTeX first.' };
      }
      const pdf = await requestPdfBytes({
        baseUrl: storage.pdfServiceBaseUrl,
        latex,
      });
      if (!pdf.ok) {
        const msg = pdf.error.message + (pdf.error.detail ? `: ${pdf.error.detail}` : '');
        return { ok: false, error: msg };
      }
      const base64 = arrayBufferToBase64(pdf.value);
      return {
        ok: true,
        body: { kind: 'pdf', base64 },
      };
    }
    default:
      return { ok: false, error: 'Unknown request type.' };
  }
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener(
    (message: BackgroundRequest, _sender, sendResponse) => {
      void handleMessage(message).then(sendResponse);
      return true;
    },
  );
});
