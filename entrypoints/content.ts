import type {
  ContentExtractRequest,
  ContentExtractResponse,
} from '@/lib/messaging';
import { extractVisibleTextFromDocument } from '@/lib/extractDom';

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  runAt: 'document_idle',
  main() {
    browser.runtime.onMessage.addListener(
      (msg: ContentExtractRequest, _sender, sendResponse) => {
        if (msg?.type !== 'resumeTailor.extract') {
          return;
        }
        try {
          const text = extractVisibleTextFromDocument(document);
          const payload: ContentExtractResponse = {
            ok: true,
            text,
            url: location.href,
            length: text.length,
          };
          sendResponse(payload);
        } catch (e) {
          const errMsg = e instanceof Error ? e.message : String(e);
          const payload: ContentExtractResponse = {
            ok: false,
            error: errMsg,
          };
          sendResponse(payload);
        }
        return true;
      },
    );
  },
});
