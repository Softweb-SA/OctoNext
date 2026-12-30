import { Component, ElementRef, inject } from '@angular/core';

const DELAY_MS = 250;
const EDGE = 8;

/** Shows the title of whatever is under the mouse or has the keyboard focus, sooner and larger than the browser does. One for the whole app. */
@Component({
  selector: 'app-tooltip',
  template: '',
  host: {
    popover: 'manual',
    'aria-hidden': 'true', // screen readers read the name of the element itself
    '(document:pointerover)': "$event.pointerType === 'mouse' && over($event.target)",
    '(document:focusin)': 'focused($event.target)',
    '(document:focusout)': 'hide()',
    '(document:pointerdown)': 'hide()',
    '(document:keydown.escape)': 'hide()',
    '(window:scroll)': 'hide()',
    '(window:blur)': 'hide()',
  },
  styles: `
    :host { position: fixed; inset: auto; margin: 0; max-width: min(280px, calc(100vw - 16px)); padding: 0.4rem 0.65rem; border: 1px solid var(--border-strong); border-radius: 8px; background: var(--popover); color: var(--on-bg); box-shadow: var(--shadow-lg); font-size: 0.82rem; line-height: 1.35; pointer-events: none; }
  `,
})
export class TooltipComponent {
  private readonly tip = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private target: HTMLElement | null = null;
  private text = '';
  private timer = 0;

  protected over(from: EventTarget | null) {
    const el = from instanceof Element ? from.closest<HTMLElement>('[title]') : null;
    if (this.target && from instanceof Node && this.target.contains(from) && !el) return;
    this.hide();
    if (!el?.title) return;
    this.target = el;
    this.text = el.title;
    el.removeAttribute('title'); // or the browser shows its own as well
    this.timer = window.setTimeout(() => this.show(), DELAY_MS);
  }

  protected focused(target: EventTarget | null) {
    if (target instanceof Element && target.matches(':focus-visible')) this.over(target);
  }

  protected hide() {
    clearTimeout(this.timer);
    // Angular may have set a new title in the meantime
    if (this.target && !this.target.title) this.target.title = this.text;
    this.target = null;
    if (this.tip.matches(':popover-open')) this.tip.hidePopover();
  }

  private show() {
    if (!this.target?.isConnected) return;
    this.tip.textContent = this.text;
    this.tip.showPopover();
    const at = this.target.getBoundingClientRect();
    const { width, height } = this.tip.getBoundingClientRect();
    const above = at.top - height - EDGE;
    this.tip.style.left = `${Math.max(EDGE, Math.min(innerWidth - width - EDGE, at.left + (at.width - width) / 2))}px`;
    this.tip.style.top = `${above >= EDGE ? above : Math.min(at.bottom + EDGE, innerHeight - height - EDGE)}px`;
  }
}
