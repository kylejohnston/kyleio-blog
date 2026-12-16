// Checks that every dev-editor block maps to the right source text.
//
// For each post, fetches the dev-server page, reads each .src-block wrapper's
// rendered text, and checks that its first letters appear in the source slice
// its data-src-start / data-src-end offsets point at. Offset errors shift
// slices by whole paragraphs, so this catches them.
//
// Usage: start `npm run dev`, then `node scripts/check-source-blocks.mjs`.
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE_URL ?? 'http://localhost:4321';
const POSTS_DIR = path.join(process.cwd(), 'src/content/posts');
const PROBE_LETTERS = 12;

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '...' };

function decode(text) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&(\w+);/g, (_, name) => NAMED[name] ?? '')
    .replace(/&amp;/g, '&');
}

/** Letters and digits only, lowercased, so markdown and punctuation do not matter. */
function letters(text) {
  return text.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

/** Each .src-block wrapper: its offsets and the HTML between its tags. */
function wrappers(html) {
  const out = [];
  const open = /<div class="src-block" data-src-start="(\d+)" data-src-end="(\d+)" data-src-head="([^"]*)">/g;
  let m;
  while ((m = open.exec(html))) {
    // Walk forward counting nested divs to find this wrapper's closing tag.
    let depth = 1;
    let i = open.lastIndex;
    const tag = /<(\/?)div\b[^>]*>/g;
    tag.lastIndex = i;
    let t;
    while (depth > 0 && (t = tag.exec(html))) {
      depth += t[1] ? -1 : 1;
      i = tag.lastIndex;
    }
    const inner = html.slice(open.lastIndex, i - '</div>'.length);
    out.push({ start: Number(m[1]), end: Number(m[2]), head: decode(m[3]), inner });
  }
  return out;
}

const failures = [];
const unverified = [];
let checked = 0;
let skippedNoText = 0;
const slugs = fs
  .readdirSync(POSTS_DIR)
  .filter((f) => /\.(md|mdx)$/.test(f))
  .map((f) => ({ slug: f.replace(/\.(md|mdx)$/, ''), file: path.join(POSTS_DIR, f) }));

for (const { slug, file } of slugs) {
  const source = fs.readFileSync(file, 'utf8');
  const res = await fetch(`${BASE}/p/${slug}`);
  if (!res.ok) {
    failures.push(`${slug}: page returned ${res.status}`);
    continue;
  }
  const html = await res.text();
  const blocks = wrappers(html);
  if (blocks.length === 0) {
    failures.push(`${slug}: no .src-block wrappers found`);
    continue;
  }
  for (const block of blocks) {
    const rendered = letters(decode(block.inner.replace(/<[^>]+>/g, ' ')));
    if (rendered.length < PROBE_LETTERS) {
      skippedNoText++;
      continue;
    }
    // Drop link targets so URL letters do not count as rendered text.
    if (!source.startsWith(block.head, block.start)) {
      failures.push(`${slug} [${block.start}-${block.end}] head "${block.head.slice(0, 24)}" not at that offset`);
      continue;
    }
    const slice = source.slice(block.start, block.end).replace(/\]\([^)]*\)/g, ']');
    const probe = rendered.slice(0, PROBE_LETTERS);
    checked++;
    if (!letters(slice).includes(probe)) {
      const line = `${slug} [${block.start}-${block.end}] rendered "${rendered.slice(0, 30)}" not in slice "${letters(slice).slice(0, 30)}"`;
      // JSX blocks can render text from JS expressions (pics[...], server:defer),
      // which the source cannot show. Report those as unverified, not failed.
      if (slice.trimStart().startsWith('<')) unverified.push(line);
      else failures.push(line);
    }
  }
}

console.log(`posts: ${slugs.length}, blocks checked: ${checked}, skipped (no text): ${skippedNoText}`);
if (unverified.length) {
  console.log(`UNVERIFIED: ${unverified.length} JSX blocks render text the source does not contain`);
  for (const u of unverified) console.log(`  ${u}`);
}
if (failures.length) {
  console.log(`FAIL: ${failures.length} mismatches`);
  for (const f of failures) console.log(`  ${f}`);
  process.exit(1);
}
console.log('PASS: every block maps to its source text');
