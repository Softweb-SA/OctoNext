import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  it('shows the brand and one link per page', async () => {
    vi.stubGlobal('WebSocket', class { close() { /* never opens */ } });
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter(routes)] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.brand')?.textContent).toContain('OctoNext');
    expect(el.querySelectorAll('nav a').length).toBe(7);
  });
});
