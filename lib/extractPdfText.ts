import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { collapseWhitespace } from '@/lib/extractDom';

let workerConfigured = false;

function ensurePdfWorker(): void {
  if (workerConfigured) return;
  GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  workerConfigured = true;
}

function getItemStr(item: { str?: unknown }): string | null {
  if (typeof item.str === 'string') return item.str;
  return null;
}

type PositionedText = {
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
  hasEol: boolean;
};

function getTransformXY(item: { transform?: unknown }): { x: number; y: number } | null {
  const t = item.transform;
  if (!Array.isArray(t) || t.length < 6) return null;
  const x = Number(t[4]);
  const y = Number(t[5]);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y };
}

function toPositionedText(item: Record<string, unknown>): PositionedText | null {
  const str = getItemStr(item);
  if (!str || !str.trim()) return null;
  const xy = getTransformXY(item);
  if (!xy) return null;
  const width = Number(item.width);
  const height = Number(item.height);
  const fontSize = Number.isFinite(height) && height > 0 ? height : 10;
  return {
    str,
    x: xy.x,
    y: xy.y,
    width: Number.isFinite(width) && width >= 0 ? width : Math.max(1, str.length * 4),
    fontSize,
    hasEol: item.hasEOL === true,
  };
}

function normalizeLine(line: string): string {
  return collapseWhitespace(line);
}

function dehyphenateAcrossLines(text: string): string {
  // Join wrapped words like "inter-\nnational" -> "international".
  return text.replace(/([A-Za-z])-\n([a-z])/g, '$1$2');
}

function renderPageText(items: PositionedText[]): string {
  if (!items.length) return '';

  // Reading order: top->bottom, then left->right.
  const sorted = [...items].sort((a, b) => {
    if (Math.abs(b.y - a.y) > 0.5) return b.y - a.y;
    return a.x - b.x;
  });

  const lines: string[] = [];
  let lineY = sorted[0].y;
  let current = '';
  let prev: PositionedText | null = null;

  const flush = () => {
    const text = normalizeLine(current);
    if (text) lines.push(text);
    current = '';
    prev = null;
  };

  for (const item of sorted) {
    const yDelta = Math.abs(item.y - lineY);
    const lineBreakThreshold = Math.max(2.5, item.fontSize * 0.45);
    if (prev && yDelta > lineBreakThreshold) {
      flush();
      lineY = item.y;
    }

    if (prev) {
      const prevEndX = prev.x + prev.width;
      const gap = item.x - prevEndX;
      const spaceThreshold = Math.max(1.8, item.fontSize * 0.18);
      if (gap > spaceThreshold && !current.endsWith(' ')) {
        current += ' ';
      }
    }

    current += item.str;
    prev = item;

    if (item.hasEol) {
      flush();
      lineY = item.y;
    }
  }
  flush();

  return dehyphenateAcrossLines(lines.join('\n'))
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extract plain text from a PDF buffer (popup/options only; needs DOM/worker).
 */
export async function extractTextFromPdf(data: ArrayBuffer): Promise<string> {
  ensurePdfWorker();

  const loadingTask = getDocument({
    data: new Uint8Array(data),
    useWorkerFetch: false,
    isEvalSupported: false,
  });
  const pdf = await loadingTask.promise;
  const pageTexts: string[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const positioned: PositionedText[] = [];
    for (const item of content.items) {
      const p = toPositionedText(item as Record<string, unknown>);
      if (p) positioned.push(p);
    }
    const pageText = renderPageText(positioned);
    if (pageText) pageTexts.push(pageText);
  }

  return pageTexts.join('\n\n');
}
