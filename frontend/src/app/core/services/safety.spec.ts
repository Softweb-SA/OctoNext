import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ModalService } from '../../shared/ui/modal.service';
import { PrinterStore } from '../state/printer.store';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { GcodeService, tickDistance } from './gcode.service';
import { HeatersService } from './heaters.service';
import { NotificationsService } from './notifications.service';
import { PrintGuardService } from './print-guard.service';
import { PrinterMonitorService } from './printer-monitor.service';
import { UploadService } from './upload.service';

describe('printer safety', () => {
  let http: HttpTestingController;
  let modal: ModalService;
  const flags = (f: Record<string, boolean>) => TestBed.inject(PrinterStore).state.set({ text: '', flags: f });
  const tick = () => new Promise((r) => setTimeout(r));

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    modal = TestBed.inject(ModalService);
    TestBed.inject(AuthService).load();
    http.expectOne('/api/currentuser').flush({ name: 'me', permissions: ['CONTROL'] });
  });
  afterEach(() => http.verify());

  it('locks motion while printing and while the state is unknown', () => {
    const guard = TestBed.inject(PrintGuardService);
    const locked = (f: Record<string, boolean>) => { flags(f); return guard.motionLocked(); };
    expect(locked({})).toBe(true);
    expect(locked({ operational: true, printing: true })).toBe(true);
    expect(locked({ operational: true, cancelling: true })).toBe(true);
    expect(locked({ operational: true, paused: true })).toBe(false);
    expect(locked({ operational: true, ready: true })).toBe(false);
  });

  it('never sends motion during a print, even without the disabled button', async () => {
    flags({ operational: true, printing: true });
    const g = TestBed.inject(GcodeService);
    g.move({ x: 10 }, 3000);
    g.extrude(5, 300);
    const home = g.home();
    modal.state()?.resolve(true as never);
    await home;
  });

  it('extrudes through OctoPrint, which restores absolute extrusion for the paused print', () => {
    flags({ operational: true, paused: true });
    TestBed.inject(GcodeService).extrude(-5, 300);
    expect(http.expectOne('/api/printer/tool').request.body).toEqual({ command: 'extrude', amount: -5, speed: 300 });
  });

  it('asks before homing onto a paused print', async () => {
    flags({ operational: true, paused: true });
    const home = TestBed.inject(GcodeService).home();
    expect(modal.state()?.kind).toBe('confirm');
    modal.close();
    await home;
  });

  it('asks before heating during a job and sends nothing when declined', async () => {
    flags({ operational: true, printing: true });
    const set = TestBed.inject(HeatersService).setOne('tool', 0);
    modal.close();
    await set;
  });

  it('limits a joystick tick to what the machine can travel in that time', () => {
    expect(tickDistance(1, 50, 900, 220)).toBeCloseTo(3.3);
    expect(tickDistance(-0.5, 1, 900, 220)).toBeCloseTo(-0.5);
  });

  it('forgets the state when the printer or the server is gone', () => {
    vi.stubGlobal('WebSocket', class { close() { /* never opens */ } });
    vi.useFakeTimers();
    flags({ operational: true });
    TestBed.inject(PrinterMonitorService).start();
    http.expectOne('/api/job').flush({ state: 'Offline' });
    http.expectOne((r) => r.url === '/api/printer').flush('', { status: 409, statusText: 'Conflict' });
    expect(TestBed.inject(PrinterStore).state()).toEqual({ text: 'Offline', flags: {} });
    flags({ operational: true });
    vi.advanceTimersByTime(4000);
    http.expectOne('/api/job').error(new ProgressEvent('error'));
    expect(TestBed.inject(PrintGuardService).motionLocked()).toBe(true);
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('does not replace a file without asking', async () => {
    const file = new File(['G28'], 'part.gcode');
    const upload = TestBed.inject(UploadService).upload([file], '');
    const first = http.expectOne('/api/files/local');
    expect(first.request.body.get('noOverwrite')).toBe('true');
    first.flush('', { status: 409, statusText: 'Conflict' });
    await tick();
    expect(modal.state()?.kind).toBe('confirm');
    modal.state()?.resolve(true as never);
    await tick();
    const second = http.expectOne('/api/files/local');
    expect(second.request.body.has('noOverwrite')).toBe(false);
    second.flush({});
    await upload;
    expect(TestBed.inject(UploadService).progress()).toBeNull();
  });

  it('reports a cancelled print once', () => {
    const n = TestBed.inject(NotificationsService);
    n.handleEvent('PrintCancelled', { name: 'a' });
    n.handleEvent('PrintFailed', { name: 'a', reason: 'cancelled' });
    n.handleEvent('PrintFailed', { name: 'b', reason: 'error' });
    expect(n.items().map((i) => i.level)).toEqual(['error', 'warn']);
  });

  it('connects with the preferred connector of OctoPrint 2 and plainly on 1.x', () => {
    const api = TestBed.inject(ApiService);
    const post = (options: object) => {
      api.connect().subscribe();
      http.expectOne((r) => r.method === 'GET').flush({ options });
      const req = http.expectOne((r) => r.method === 'POST').request;
      return [req.body, (req.headers as HttpHeaders).get('X-OctoPrint-Api-Version')];
    };
    expect(post({ preferredConnector: { connector: 'moonraker', parameters: { host: 'x' } } })).toEqual([{ command: 'connect', connector: 'moonraker', parameters: { host: 'x' } }, '2.0.0']);
    expect(post({ ports: [] })).toEqual([{ command: 'connect' }, null]);
  });
});
