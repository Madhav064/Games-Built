// Tiny DOM helpers for building screens from template strings.

/** Builds one element from an HTML string. */
export function html<T extends HTMLElement = HTMLElement>(markup: string): T {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild as T;
}

/** Finds a child element; throws during development if a screen's markup and code drift apart. */
export function $<T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string): T {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`UI element not found: ${sel}`);
  return el;
}

export function $$<T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string): T[] {
  return [...root.querySelectorAll<T>(sel)];
}

/** Click handler that also drops focus so Space/Enter don't re-trigger the button mid-game. */
export function onTap(el: HTMLElement, fn: (e: MouseEvent) => void): void {
  el.addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); fn(e); });
}

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export function formatTime(s: number | null): string {
  if (s === null) return '—';
  return `${s.toFixed(1)}s`;
}
