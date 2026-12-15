// Splits raw .md/.mdx post source into top-level blocks, keeping character
// offsets so an edited block can be spliced back into the original file.
// Dev-only editing uses this; it is not part of the rendered site.

export interface SourceRange {
  start: number;
  end: number;
  text: string;
}

export interface ParsedPost {
  frontmatter: SourceRange | null;
  blocks: SourceRange[];
}

interface Line {
  text: string;
  start: number;
  end: number;
}

function splitLines(source: string): Line[] {
  const lines: Line[] = [];
  let start = 0;
  while (true) {
    let end = source.indexOf('\n', start);
    if (end === -1) end = source.length;
    lines.push({ text: source.slice(start, end), start, end });
    if (end === source.length) break;
    start = end + 1;
  }
  return lines;
}

export function splitPost(source: string): ParsedPost {
  const lines = splitLines(source);
  let bodyIndex = 0;
  let frontmatter: SourceRange | null = null;

  if (lines[0] && lines[0].text.trim() === '---') {
    const close = lines.findIndex((line, i) => i > 0 && line.text.trim() === '---');
    if (close !== -1) {
      const end = lines[close].end;
      frontmatter = { start: 0, end, text: source.slice(0, end) };
      bodyIndex = close + 1;
    }
  }

  const blocks: SourceRange[] = [];
  let current: { start: number; end: number } | null = null;
  let fence: string | null = null;

  const flush = () => {
    if (!current) return;
    blocks.push({ ...current, text: source.slice(current.start, current.end) });
    current = null;
  };

  // Markdown starts a new node at these lines even without a blank line before.
  const HEADING = /^#{1,6}\s/;
  const RULE = /^([-*_])(\s*\1){2,}$/;
  const LIST_ITEM = /^([-*+]|\d+[.)])\s/;
  const TAG_START = /^<[A-Za-z]/;
  let listBlock = false;
  let blockStartsWithTag = false;

  for (const line of lines.slice(bodyIndex)) {
    const trimmed = line.text.trim();

    // Blank lines end a block, except inside a fenced code block.
    if (fence === null && trimmed === '') {
      flush();
      continue;
    }

    if (fence === null) {
      const open = /^(`{3,}|~{3,})/.exec(trimmed);
      if (HEADING.test(trimmed) || RULE.test(trimmed)) {
        // Single-line nodes: their own block.
        flush();
        current = { start: line.start, end: line.end };
        flush();
        continue;
      }
      // A tag at column 0 starts a JSX/HTML node, even right after a paragraph.
      const tagStart = TAG_START.test(line.text) && current !== null && !blockStartsWithTag;
      if (open || tagStart || (LIST_ITEM.test(trimmed) && !listBlock)) flush();
    }

    if (current === null) {
      current = { start: line.start, end: line.end };
      listBlock = fence === null && LIST_ITEM.test(trimmed);
      blockStartsWithTag = TAG_START.test(line.text);
    } else {
      current.end = line.end;
    }

    if (fence === null) {
      const open = /^(`{3,}|~{3,})/.exec(trimmed);
      if (open) fence = open[1];
    } else {
      const close = new RegExp(`^${fence[0]}{${fence.length},}$`);
      if (close.test(trimmed)) fence = null;
    }
  }
  flush();

  return { frontmatter, blocks };
}

// Blocks that produce a DOM node when rendered. Imports, exports and MDX
// comments render nothing, so they are skipped when matching DOM to source.
export function renderedBlocks(parsed: ParsedPost): SourceRange[] {
  return parsed.blocks.filter((block) => {
    const text = block.text.trimStart();
    return !/^(import|export)\s/.test(text) && !text.startsWith('{/*');
  });
}
