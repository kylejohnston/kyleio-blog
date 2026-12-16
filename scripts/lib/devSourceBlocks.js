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

export default function rehypeDevSourceBlocks() {
  /** @param {any} tree */
  return (tree) => {
    if (!devSourceBlocks.enabled) return;

    tree.children = tree.children.map((/** @type {any} */ node) => {
      if (node.type === 'text' || !node.position || isSkippedNode(node)) return node;
      return {
        type: 'element',
        tagName: 'div',
        properties: {
          className: ['src-block'],
          'data-src-start': node.position.start.offset,
          'data-src-end': node.position.end.offset,
        },
        children: [node],
        position: node.position,
      };
    });
  };
}
