// Dev-only helper for the post editor. Block offsets come from the rehype
// plugin in scripts/lib/devSourceBlocks.js; frontmatter is not part of the
// rendered tree, so its range is found here.

export interface SourceRange {
  start: number;
  end: number;
  text: string;
}

/** Range of the leading `---` frontmatter block, delimiters included. */
export function frontmatterRange(source: string): SourceRange | null {
  const first = source.indexOf('\n');
  if (first === -1 || source.slice(0, first).trim() !== '---') return null;

  let lineStart = first + 1;
  while (lineStart <= source.length) {
    let lineEnd = source.indexOf('\n', lineStart);
    if (lineEnd === -1) lineEnd = source.length;
    if (source.slice(lineStart, lineEnd).trim() === '---') {
      return { start: 0, end: lineEnd, text: source.slice(0, lineEnd) };
    }
    if (lineEnd === source.length) break;
    lineStart = lineEnd + 1;
  }
  return null;
}

/** The YAML between the frontmatter delimiters, without the delimiter lines. */
export function frontmatterInner(source: string, range: SourceRange): string {
  const openingEnd = source.indexOf('\n');
  // The closing delimiter is preceded by a newline; range.end is after "---".
  return source.slice(openingEnd + 1, range.end - '\n---'.length);
}

/** Rebuild the frontmatter block from its inner YAML. */
export function frontmatterBlock(inner: string): string {
  return `---\n${inner}\n---`;
}
