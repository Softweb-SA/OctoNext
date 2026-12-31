import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { CurrentMessage, PrinterStore } from '../state/printer.store';
import { ConfigService } from './config.service';
import { NotificationsService } from './notifications.service';
import { UpdatesService } from './updates.service';

export type SocketStatus = 'connecting' | 'connected' | 'disconnected';

interface PushMessage {
  current?: CurrentMessage;
  history?: CurrentMessage;
  event?: { type?: string; payload?: Record<string, unknown> | null };
  plugin?: { plugin?: string; data?: unknown };
  reauthRequired?: unknown;
}

/** Live connection to OctoPrint's push API. Messages end up in PrinterStore and NotificationsService. */
@Injectable({ providedIn: 'root' })
export class SocketService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(ConfigService);
  private readonly store = inject(PrinterStore);
  private readonly notifications = inject(NotificationsService);
  private readonly updates = inject(UpdatesService);
  private socket: WebSocket | null = null;
  private attempt = 0;

  readonly status = signal<SocketStatus>('disconnected');
  /** When printer data arrived last. An open socket alone proves nothing: it goes silent after a logout. */
  lastData = 0;

  connect() {
    if (this.socket) return;
    this.status.set('connecting');
    const socket = new WebSocket(new URL(this.config.url('/sockjs/websocket'), location.href.replace(/^http/, 'ws')));
    this.socket = socket;
    socket.onopen = () => {
      this.attempt = 0;
      this.status.set('connected');
      this.authenticate(socket);
    };
    socket.onmessage = (e: MessageEvent<string>) => this.dispatch(e.data, socket);
    socket.onclose = () => {
      this.socket = null;
      this.status.set('disconnected');
      this.lastData = 0;
      this.store.forgetState();
      this.updates.connectionLost();
      setTimeout(() => this.connect(), Math.min(1000 * 2 ** ++this.attempt, 15000));
    };
  }

  // OctoPrint sends printer data only after "<user>:<session>".
  private authenticate(socket: WebSocket) {
    this.http.post<{ name?: string; session?: string }>('/api/login', { passive: true }).subscribe({
      next: ({ name, session }) => {
        if (name && session && socket.readyState === socket.OPEN) {
          socket.send(JSON.stringify({ auth: `${name}:${session}` }));
        }
      },
      error: () => undefined, // PrinterMonitorService polls as a fallback
    });
  }

  /** OctoPrint itself only remembers half an hour. */
  private loadOlderTemperatures() {
    this.http.get<{ rows: [number, ...(number | null)[]][] }>('/plugin/octonext/temperatures').subscribe({
      next: ({ rows }) => this.store.addHistory(rows.map(([time, tool, toolTarget, bed, bedTarget]) => ({ time: time * 1000, tool, toolTarget, bed, bedTarget }))),
      error: () => undefined, // the chart then starts with what OctoPrint sent
    });
  }

  private dispatch(raw: string, socket: WebSocket) {
    let message: PushMessage;
    try {
      message = JSON.parse(raw) as PushMessage;
    } catch {
      return;
    }
    if (message.history || message.current) this.lastData = Date.now();
    if (message.history) {
      this.store.applyHistory(message.history);
      this.loadOlderTemperatures();
    }
    if (message.current) this.store.applyCurrent(message.current);
    if (message.event?.type) this.notifications.handleEvent(message.event.type, message.event.payload ?? null);
    if (message.plugin?.plugin === 'softwareupdate') this.updates.handleMessage(message.plugin.data);
    else if (message.plugin) this.notifications.handlePluginMessage(message.plugin.plugin, message.plugin.data);
    if (message.reauthRequired) this.authenticate(socket);
  }
}
