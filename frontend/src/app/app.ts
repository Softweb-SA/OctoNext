import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslationKey } from './core/i18n/en';
import { I18nService } from './core/i18n/i18n.service';
import { AuthService } from './core/services/auth.service';
import { ConfigService } from './core/services/config.service';
import { ExpandService } from './core/services/expand.service';
import { PrinterMonitorService } from './core/services/printer-monitor.service';
import { ThemeService } from './core/services/theme.service';
import { UpdatesService } from './core/services/updates.service';
import { SHORTCUTS, shortcutFor } from './core/utils/shortcuts';
import { LanguageMenuComponent } from './shared/ui/language-menu.component';
import { ModalHostComponent } from './shared/ui/modal-host.component';
import { NotificationsBellComponent } from './shared/ui/notifications-bell.component';
import { PowerMenuComponent } from './shared/ui/power-menu.component';
import { TooltipComponent } from './shared/ui/tooltip.component';
import { UpdateBannerComponent } from './shared/ui/update-banner.component';

@Component({
  selector: 'app-root',
  imports: [LanguageMenuComponent, ModalHostComponent, NgTemplateOutlet, NotificationsBellComponent, PowerMenuComponent, RouterLink, RouterLinkActive, RouterOutlet, TooltipComponent, UpdateBannerComponent],
  templateUrl: './app.shell.html',
  styleUrl: './app.scss',
  host: { '(document:keydown)': 'onKey($event)' },
})
export class App {
  private readonly auth = inject(AuthService);
  private readonly config = inject(ConfigService);
  private readonly router = inject(Router);
  private readonly expand = inject(ExpandService);
  protected readonly i18n = inject(I18nService);
  protected readonly theme = inject(ThemeService);
  protected readonly themeLabel = computed(() => this.i18n.t(this.theme.theme() === 'dark' ? 'theme.toLight' : 'theme.toDark'));
  protected readonly version = this.config.config.version;
  protected readonly classicUrl = this.config.url('/?octonext=0');
  protected readonly updates = inject(UpdatesService);
  // On phones the bar has room for six; the others are in the power menu and at the end of the page.
  private readonly pages: { path: string; label: TranslationKey; icon: string; wideOnly?: boolean }[] = [
    { path: '/dashboard', label: 'nav.dashboard', icon: 'space_dashboard' },
    { path: '/control', label: 'nav.control', icon: 'tune' },
    { path: '/camera', label: 'camera.title', icon: 'videocam' },
    { path: '/timelapse', label: 'nav.timelapse', icon: 'movie' },
    { path: '/viewer', label: 'nav.viewer', icon: 'layers' },
    { path: '/terminal', label: 'nav.terminal', icon: 'terminal' },
    { path: '/settings', label: 'nav.settings', icon: 'settings', wideOnly: true },
    { path: '/about', label: 'nav.about', icon: 'info', wideOnly: true },
  ];
  protected readonly nav = computed(() => this.pages.filter((p) => p.path !== '/settings' || this.auth.can('SETTINGS')));

  constructor() {
    this.auth.load();
    inject(PrinterMonitorService).start();
  }

  protected keyOf(path: string) { return SHORTCUTS.find((s) => s.path === path && !s.expand && !s.focus)?.key ?? ''; }

  protected async onKey(e: KeyboardEvent) {
    const shortcut = shortcutFor(e);
    if (!shortcut || document.querySelector('dialog[open], [aria-modal=true]')) return;
    e.preventDefault();
    if (!shortcut.expand) this.expand.open.set(null);
    await this.router.navigateByUrl(shortcut.path);
    if (shortcut.expand) this.expand.toggle(shortcut.expand);
    if (shortcut.focus) document.getElementById(shortcut.focus)?.focus();
  }
}
