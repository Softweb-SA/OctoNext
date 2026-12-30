import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { PrinterStore } from '../state/printer.store';
import { ApiService } from './api.service';
import { SocketService } from './socket.service';

const POLL_MS = 4000;

/** Keeps PrinterStore honest: asks the server whenever the socket has been silent. Runs as long as the app. */
@Injectable({ providedIn: 'root' })
export class PrinterMonitorService {
  private readonly api = inject(ApiService);
  private readonly socket = inject(SocketService);
  private readonly store = inject(PrinterStore);

  start() {
    this.socket.connect();
    this.refresh();
    setInterval(() => {
      if (Date.now() - this.socket.lastData > POLL_MS) this.refresh();
    }, POLL_MS);
  }

  private refresh() {
    const askedAt = Date.now();
    const stale = () => this.socket.lastData > askedAt; // the socket was faster, its data is newer
    this.api.getJob().subscribe({
      next: ({ job, progress, state }) => {
        if (stale()) return;
        this.store.applyCurrent({ job, progress });
        this.api.getPrinter().subscribe({
          next: (res) => { if (!stale()) this.store.applyPrinter(res); },
          // 409: OctoPrint runs, the printer is not connected. Its job state then says "Offline" or an error.
          error: (e: HttpErrorResponse) => { if (!stale()) this.store.forgetState(e.status === 409 ? state : ''); },
        });
      },
      error: () => { if (!stale()) this.store.forgetState(); },
    });
  }
}
