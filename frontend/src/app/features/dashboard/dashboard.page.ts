import { Component, inject, signal } from '@angular/core';
import { OctoprintFile } from '../../core/models/files.model';
import { I18nService } from '../../core/i18n/i18n.service';
import { SocketService } from '../../core/services/socket.service';
import { PrinterStore } from '../../core/state/printer.store';
import { FilesBrowserComponent } from '../../shared/ui/files-browser.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { ModelDialogComponent } from '../model/model-dialog.component';
import { CameraCardComponent } from './camera-card.component';
import { ConnectionButtonComponent } from './connection-button.component';
import { JobCardComponent } from './job-card.component';
import { ModelCardComponent } from './model-card.component';
import { PreheatCardComponent } from './preheat-card.component';
import { TemperatureCardComponent } from './temperature-card.component';
import { TemperatureChartComponent } from './temperature-chart.component';

@Component({
  selector: 'app-dashboard-page',
  imports: [
    CameraCardComponent, ConnectionButtonComponent, FilesBrowserComponent, JobCardComponent, ModelCardComponent, ModelDialogComponent,
    PageHeaderComponent, PreheatCardComponent, TemperatureCardComponent, TemperatureChartComponent,
  ],
  template: `
    <app-page-header [title]="i18n.t('nav.dashboard')">
      <span class="status dim" role="status">
        <span class="led" [class.live]="socket.status() === 'connected'"></span>
        {{ store.state().text || i18n.t('status.unknown') }}
        @if (socket.status() !== 'connected') {
          ({{ i18n.t(socket.status() === 'connecting' ? 'status.connecting' : 'status.offline') }})
        }
      </span>
      <app-connection-button />
    </app-page-header>

    <app-job-card class="block" [files]="files()" />

    <section class="grid">
      <app-temperature-card heater="tool" />
      <app-temperature-card heater="bed" />
      <app-preheat-card />
      <app-temperature-chart class="chart" />
    </section>

    <section class="views">
      <app-camera-card />
      <app-model-card />
    </section>

    <app-files-browser (filesChange)="files.set($event)" />
    <app-model-dialog />
  `,
  styles: `
    .status { display: inline-flex; align-items: center; gap: 0.5rem; }
    .block { display: block; margin-bottom: 1rem; }
    .grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(0, 1.9fr);
      gap: 1rem;
      margin-bottom: 1rem;
    }
    .views { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; margin-bottom: 1rem; }

    @media (max-width: 1400px) {
      .grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .chart { grid-column: 1 / -1; }
    }
    @media (max-width: 720px) {
      .grid, .views { grid-template-columns: minmax(0, 1fr); }
    }
  `,
})
export class DashboardPage {
  protected readonly i18n = inject(I18nService);
  protected readonly socket = inject(SocketService);
  protected readonly store = inject(PrinterStore);
  protected readonly files = signal<OctoprintFile[]>([]);
}
