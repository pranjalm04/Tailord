import { describe, expect, it } from 'vitest';
import {
  defaultResumeTailorStorageV1,
  parseStoredV1,
  resumeTailorStorageV1Schema,
} from '@/storage/schema';

describe('resumeTailorStorageV1Schema', () => {
  it('accepts a valid v1 object', () => {
    const v = defaultResumeTailorStorageV1();
    const r = resumeTailorStorageV1Schema.safeParse(v);
    expect(r.success).toBe(true);
  });

  it('parseStoredV1 falls back to defaults on garbage', () => {
    const v = parseStoredV1({ not: 'valid' });
    expect(v.schemaVersion).toBe(1);
    expect(v.openaiApiKey).toBe('');
  });
});
