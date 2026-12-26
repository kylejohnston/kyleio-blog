// Place any global data in this file.
// You can import this data from anywhere in your site by using the `import` keyword.

export const SITE_TITLE = 'Kyle Johnston\'s creative journal';
export const SITE_DESCRIPTION = 'A collection of things I\'ve made, written, and that spark my curiosity';
export const SITE_URL = 'https://kyleio.com';

// The closed set of post tags. Keep in sync with the `.post`/`.log`/`.short`/`.page`/`.project`
// hover-color rules in src/styles/global.css, which can't import this directly.
export const TAGS = ['post', 'log', 'short', 'page', 'project'] as const;

export const RAINDROP_COLLECTION_ID = '58403513';

// Background colors. Layout.astro turns these into --back, --cooler and theme-color;
// src/scripts/edges.ts picks between them for the screen edges.
export const PALETTE = {
  page: '#fbf9f9',
  footer: '#5555bb',
} as const;
