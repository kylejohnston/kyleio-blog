import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Dev-only rehype plugin. Wraps each top-level node of a post in a div that
// records its source offsets, so the dev editor can map a clicked block to
// its exact range in the .md/.mdx file. Nothing is added to production builds.

/** Set by the dev server plugin in astro.config.mjs. Stays false for builds. */
export const devSourceBlocks = { enabled: false };

/** @param {any} node */
function isSkippedNode(node) {
  if (node.type === 'mdxjsEsm') return true; // import/export: renders nothing
  // {/* comments */} render nothing
  if (node.type === 'mdxFlowExpression' && /^\s*\/\*/.test(node.value ?? '')) return true;
  return false;
}

const HEAD_LENGTH = 24;

/** @param {any} file */
function filePath(file) {
  const path = String(file.path);
  return path.startsWith('file:') ? fileURLToPath(path) : path;
}

/**
 * Offset of the parsed text inside the file on disk. Astro strips frontmatter
 * from .md files before parsing, so their positions start at the body, not at
 * the top of the file. MDX is parsed whole. Returns null when the mapping
 * cannot be verified, in which case nothing is wrapped.
 * @param {any} file
 * @returns {number | null}
 */
export function sourceOffset(file) {
  if (!file.path) return null;
  let raw;
  try {
    raw = fs.readFileSync(filePath(file), 'utf8');
  } catch {
    return null;
  }
  const body = String(file.value ?? '');
  // MDX keeps the file's length (frontmatter is blanked), so positions line up.
  if (raw.length === body.length) return 0;
  // Astro may trim the body, so find where it starts rather than assume the end.
  const index = raw.indexOf(body);
  return index === -1 ? null : index;
}

export default function rehypeDevSourceBlocks() {
  /**
   * @param {any} tree
   * @param {any} file
   */
  return (tree, file) => {
    if (!devSourceBlocks.enabled) return;
    const offset = sourceOffset(file);
    if (offset === null) return;
    // The first characters of each block, stored so the editor can refuse
    // when the offsets no longer match the file (for example, a stale cache).
    const raw = fs.readFileSync(filePath(file), 'utf8');

    tree.children = tree.children.map((/** @type {any} */ node) => {
      if (node.type === 'text' || !node.position || isSkippedNode(node)) return node;
      return {
        type: 'element',
        tagName: 'div',
        properties: {
          className: ['src-block'],
          'data-src-start': node.position.start.offset + offset,
          'data-src-end': node.position.end.offset + offset,
          'data-src-head': raw.slice(node.position.start.offset + offset, node.position.start.offset + offset + HEAD_LENGTH),
        },
        children: [node],
        position: node.position,
      };
    });
  };
}
