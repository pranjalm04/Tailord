import { describe, expect, it } from 'vitest';
import { collapseWhitespace } from '@/lib/extractDom';

describe('extractDom helpers', () => {
  it('collapses whitespace', () => {
    expect(collapseWhitespace('  a \n  b  ')).toBe('a b');
  });
});
