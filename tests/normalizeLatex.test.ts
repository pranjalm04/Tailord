import { describe, expect, it } from 'vitest';
import { normalizeLatexSource } from '@/lib/normalizeLatex';

describe('normalizeLatexSource', () => {
  it('converts slash-escaped commands and /n tokens', () => {
    const input =
      '/documentclass[letterpaper,12pt]{article}/n/usepackage{enumitem}/n/begin{document}/nHello/n/end{document}';
    const out = normalizeLatexSource(input);
    expect(out).toContain('\\documentclass[letterpaper,12pt]{article}');
    expect(out).toContain('\\usepackage{enumitem}');
    expect(out).toContain('\\begin{document}');
    expect(out).toContain('\\end{document}');
    expect(out).not.toContain('/documentclass');
    expect(out).not.toContain('/n');
  });

  it('converts literal escaped newline tokens from JSON', () => {
    const input =
      '\\documentclass[letterpaper,12pt]{article}\\n\\usepackage{enumitem}\\n\\begin{document}\\nHello\\n\\end{document}';
    const out = normalizeLatexSource(input);
    expect(out).toContain('\\documentclass[letterpaper,12pt]{article}\n\\usepackage{enumitem}');
    expect(out).toContain('\n\\begin{document}\n');
    expect(out).toContain('\n\\end{document}');
    expect(out).not.toContain('\\n');
  });

  it('does not break LaTeX commands starting with \\t', () => {
    const input = '\\addtolength{\\textwidth}{1.6in}\\n\\setlength{\\tabcolsep}{0in}';
    const out = normalizeLatexSource(input);
    expect(out).toContain('\\addtolength{\\textwidth}{1.6in}');
    expect(out).toContain('\\setlength{\\tabcolsep}{0in}');
    expect(out).not.toContain('\t');
  });

  it('does not break LaTeX commands starting with \\n', () => {
    const input = '\\newcommand{\\resumeItem}[1]{\\item #1}\\n\\begin{document}\\nHello\\n\\end{document}';
    const out = normalizeLatexSource(input);
    expect(out).toContain('\\newcommand{\\resumeItem}[1]{\\item #1}');
    expect(out).toContain('\n\\begin{document}\n');
    expect(out).toContain('\n\\end{document}');
    expect(out).not.toContain('\newcommand');
  });
});

