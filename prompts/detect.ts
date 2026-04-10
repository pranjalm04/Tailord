/** Placeholder: refine copy later. */
export const DETECT_SYSTEM = `You are a classifier. Decide if the provided web page text is primarily a job description (role, responsibilities, requirements).
Respond with JSON only, no markdown, matching this shape:
{"isJobDescription":boolean,"confidence":number between 0 and 1,"reason":string under 500 chars}`;

export function buildDetectUser(pageText: string): string {
  return `Page text:\n---\n${pageText}\n---`;
}
