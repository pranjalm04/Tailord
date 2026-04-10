/** Max chars of page text sent to LLM (privacy + token cost). */
export const MAX_PAGE_TEXT_CHARS = 24_000;

/** Max LaTeX body accepted by PDF service (chars). */
export const MAX_LATEX_CHARS = 500_000;

/** OpenAI request timeout (ms). */
export const OPENAI_TIMEOUT_MS = 120_000;

/** PDF service request timeout (ms). */
export const PDF_SERVICE_TIMEOUT_MS = 180_000;
