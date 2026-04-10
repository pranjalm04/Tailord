export const SCORE_SYSTEM = `You score how well a resume matches a job description for ATS-style relevance.
Respond with JSON only: {"score":0-100,"missingKeywords":string[],"suggestions":string[]}
Keep missingKeywords under 50 items and suggestions under 30.`;

export function buildScoreUser(input: {
  resumeText: string;
  jobPageText: string;
  rulesText: string;
}): string {
  return `Rules (may be empty):\n${input.rulesText || '(none)'}\n\nResume:\n---\n${input.resumeText}\n---\n\nJob description / page text:\n---\n${input.jobPageText}\n---`;
}
