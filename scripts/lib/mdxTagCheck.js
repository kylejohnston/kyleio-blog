// Dev-only check run before saving an .mdx file. It is not a full MDX parser.
// It catches the usual breakage from editing: an unclosed or mismatched JSX/HTML
// tag, or a tag cut off at the end of the text. Code fences and inline code are
// ignored. Returns null when the text passes, or a message naming the line.

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

/** @param {string} text */
function blankCode(text) {
  // Keep newlines so line numbers still match the original text.
  const blank = (/** @type {string} */ s) => s.replace(/[^\n]/g, ' ');
  return text
    .replace(/^(`{3,}|~{3,})[\s\S]*?^\1[ \t]*$/gm, blank)
    .replace(/`[^`\n]*`/g, blank);
}

/** @param {string} text @param {number} index */
function lineAt(text, index) {
  return text.slice(0, index).split('\n').length;
}

/** @param {string} source @returns {string | null} */
export function checkJsxTags(source) {
  const text = blankCode(source);
  const stack = [];
  const tag = /<(\/?)([A-Za-z][\w.]*)((?:\s[^<>]*)?)(\/?)>/g;
  let m;
  while ((m = tag.exec(text))) {
    const [, closing, name, attrs, slash] = m;
    const selfClosing = slash === '/' || /\/\s*$/.test(attrs);
    if (selfClosing) continue;
    if (!closing) {
      if (!VOID.has(name)) stack.push({ name, line: lineAt(text, m.index) });
      continue;
    }
    const open = stack.pop();
    if (!open) return `line ${lineAt(text, m.index)}: </${name}> has no opening tag`;
    if (open.name !== name) {
      return `line ${lineAt(text, m.index)}: </${name}> closes <${open.name}> from line ${open.line}`;
    }
  }
  if (stack.length) {
    const open = stack[stack.length - 1];
    return `line ${open.line}: <${open.name}> is never closed`;
  }
  // A tag cut off at the end of the text, or before the next tag, with no ">".
  const cut = /<\/?[A-Za-z][\w.]*(?![^<]*>)/.exec(text);
  if (cut) return `line ${lineAt(text, cut.index)}: "${cut[0]}" is missing its closing ">"`;
  return null;
}
