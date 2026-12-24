// Keeps the colors behind the browser's top and bottom bars matched to the
// background at each edge of the viewport. The footer is the only background
// that differs from the page, so each edge is one of two colors.
import { PALETTE } from '../consts';

const root = document.documentElement;
const footer = document.querySelector('body > footer');
const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
const viewport = window.visualViewport;

let frame = 0;
let listeners: AbortController | undefined;
let observer: ResizeObserver | undefined;

function update() {
  frame = 0;
  const top = viewport?.offsetTop ?? 0;
  const bottom = top + (viewport?.height ?? window.innerHeight);
  const footerTop = footer?.getBoundingClientRect().top ?? Infinity;
  // Sample the middle of the outermost pixel row.
  const colorAt = (y: number) => (footerTop <= y ? PALETTE.footer : PALETTE.page);
  const topColor = colorAt(top + 0.5);
  root.style.setProperty('--edge-top-background', topColor);
  root.style.setProperty('--edge-bottom-background', colorAt(bottom - 0.5));
  if (themeColor && themeColor.content !== topColor) themeColor.content = topColor;
}

function schedule() {
  frame ||= requestAnimationFrame(update);
}

function start() {
  listeners = new AbortController();
  const options = { passive: true, signal: listeners.signal };
  window.addEventListener('scroll', schedule, options);
  window.addEventListener('resize', schedule, options);
  viewport?.addEventListener('resize', schedule, options);
  viewport?.addEventListener('scroll', schedule, options);
  // Page height changes: images loading, threads expanding.
  observer = new ResizeObserver(schedule);
  observer.observe(document.body);
  if (footer) observer.observe(footer);
  update();
}

function stop() {
  listeners?.abort();
  observer?.disconnect();
  cancelAnimationFrame(frame);
  frame = 0;
  root.style.removeProperty('--edge-top-background');
  root.style.removeProperty('--edge-bottom-background');
  if (themeColor) themeColor.content = PALETTE.page;
}

// These two stay attached: pageshow is how a back/forward restore starts again.
window.addEventListener('pagehide', stop);
window.addEventListener('pageshow', (event) => {
  if (event.persisted) start();
});

start();
