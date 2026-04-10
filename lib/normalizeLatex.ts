/**
 * Repairs common LLM escape glitches in LaTeX strings while keeping edits conservative.
 * Main target: slash-escaped LaTeX like "/documentclass ... /n /usepackage ...".
 */
export function normalizeLatexSource(input: string): string {
  let out = input;

  // Normalize line endings first.
  out = out.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // Convert literal escaped newline/tab sequences generated in JSON strings.
  // Important: only convert when token is standalone escape, not the start of
  // LaTeX commands like \newcommand or \textwidth.
  out = out
    .replace(/\\n(?=\\|[A-Z]|\s|$|[{}[\](),.;:!?0-9])/g, '\n')
    .replace(/\\t(?=\\|[A-Z]|\s|$|[{}[\](),.;:!?0-9])/g, '\t');

  // Convert obvious slash-escaped newline/tab tokens used by some model outputs.
  out = out.replace(/\/n/g, '\n').replace(/\/t/g, '\t');

  // If the model used forward slashes for LaTeX commands, rewrite only known command names.
  // We purposely keep this allowlist small and resume-template focused.
  out = out.replace(
    /(^|[\n\s])\/(documentclass|usepackage|begin|end|section|subsection|textbf|textit|href|item|vspace|hspace|small|large|Huge|scshape|raggedright|raggedbottom|renewcommand|newcommand|addtolength|pagestyle|fancyhf|fancyfoot|urlstyle|setlength|titleformat|pdfgentounicode|input|labelitemi|labelitemii|textwidth|oddsidemargin|evensidemargin|topmargin|textheight|tabcolsep)/g,
    '$1\\$2',
  );

  // Remove accidental duplicate blank lines from /n replacement.
  out = out.replace(/\n{3,}/g, '\n\n');

  return out.trim();
}

