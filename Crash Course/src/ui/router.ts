// Screen router: one full screen at a time (menu, stages, shop...), plus an optional modal on top
// (pause, results, confirm). Esc goes "back" on whatever is in front.

export interface Screen {
  el: HTMLElement;
  /** Esc / back gesture. Return true if handled. */
  back?(): boolean;
  /** Enter key. */
  primary?(): void;
  onHide?(): void;
}

class Router {
  private screenRoot = document.getElementById('screen')!;
  private modalRoot = document.getElementById('modal')!;
  private screen: Screen | null = null;
  private modalScreen: Screen | null = null;

  show(next: Screen | null): void {
    this.screen?.onHide?.();
    const old = this.screen?.el;
    if (old) {
      old.classList.add('leaving');
      setTimeout(() => old.remove(), 160);
    }
    this.screen = next;
    if (next) {
      next.el.classList.add('entering');
      this.screenRoot.appendChild(next.el);
      requestAnimationFrame(() => requestAnimationFrame(() => next.el.classList.remove('entering')));
      focusFirst(next.el);
    }
  }

  modal(next: Screen | null): void {
    this.modalScreen?.onHide?.();
    this.modalRoot.innerHTML = '';
    this.modalScreen = next;
    this.modalRoot.classList.toggle('show', !!next);
    if (next) {
      this.modalRoot.appendChild(next.el);
      focusFirst(next.el);
    }
  }

  get hasModal(): boolean { return !!this.modalScreen; }
  get hasScreen(): boolean { return !!this.screen; }

  /** Routes Esc/Enter to the front-most screen. Returns true if something handled it. */
  key(code: string): boolean {
    const front = this.modalScreen ?? this.screen;
    if (!front) return false;
    if (code === 'Escape') return front.back?.() ?? false;
    if (code === 'Enter' && front.primary && !(document.activeElement instanceof HTMLButtonElement)) {
      front.primary();
      return true;
    }
    return false;
  }
}

function focusFirst(el: HTMLElement): void {
  // Keyboard users get focus on the main action; pointer users never see a focus ring (see :focus-visible).
  const target = el.querySelector<HTMLElement>('[data-autofocus]');
  target?.focus({ preventScroll: true });
}

export const router = new Router();
