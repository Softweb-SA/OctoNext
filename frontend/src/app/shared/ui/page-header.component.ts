import { Component, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  template: `
    <header>
      <div>
        <h1>{{ title() }}</h1>
        @if (subtitle()) { <p class="dim">{{ subtitle() }}</p> }
      </div>
      <div class="side"><ng-content /></div>
    </header>
  `,
  styles: `
    header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.6rem 1rem; margin-bottom: 1.1rem; }
    h1 {
      margin: 0;
      font-size: clamp(1.5rem, 2.4vw, 2rem);
      letter-spacing: -0.02em;
      background: var(--title-gradient);
      background-clip: text;
      color: transparent;
    }
    p { margin: 0.2rem 0 0; }
    .side { display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem 1rem; }
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
}
