import { z } from 'zod';

export const jobDetectionOutputSchema = z.object({
  isJobDescription: z.boolean(),
  confidence: z.number().min(0).max(1),
  reason: z.string().max(500),
});

export const scoreOutputSchema = z.object({
  score: z.number().min(0).max(100),
  missingKeywords: z.array(z.string()).max(50),
  suggestions: z.array(z.string()).max(30),
});

export const tailorOutputSchema = z.object({
  tailoredResumeText: z.string().max(100_000),
});

export const latexOutputSchema = z.object({
  latex: z.string().max(500_000),
});

export type JobDetectionOutput = z.infer<typeof jobDetectionOutputSchema>;
export type ScoreOutput = z.infer<typeof scoreOutputSchema>;
export type TailorOutput = z.infer<typeof tailorOutputSchema>;
export type LatexOutput = z.infer<typeof latexOutputSchema>;
