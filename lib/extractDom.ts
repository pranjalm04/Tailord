/**
 * Pure helpers for visible text extraction (testable without DOM in full CI when using jsdom later).
 */

export function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Remove script/style/noscript and return innerText normalized. Pass a Document (e.g. document in content script). */
export function extractVisibleTextFromDocument(doc: Document): string {
  const root = doc.body ?? doc.documentElement;
  if (!root) return '';

  const clone = root.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('script, style, noscript, svg').forEach((el) => el.remove());

  const raw = clone.innerText ?? '';
  return collapseWhitespace(raw);
}
