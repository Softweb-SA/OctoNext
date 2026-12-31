import { HttpClient, HttpErrorResponse, HttpEvent, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, switchMap } from 'rxjs';
import { CurrentUserResponse } from '../models/auth.model';
import { FilesResponse } from '../models/files.model';
import { JobResponse } from '../models/job.model';
import { PrinterResponse } from '../models/printer.model';
import { TimelapseConfig, TimelapseResponse } from '../models/timelapse.model';
import { WebcamSettings } from '../models/webcam.model';
import type { UpdateCheckResponse } from './updates.service';

export interface CameraSettings { stream: string; snapshot: string; flipH: boolean; flipV: boolean; rotate90: boolean; }

/** Only OctoPrint 2 knows connectors; 1.x ignores the header and answers without preferredConnector. */
const V2 = new HttpHeaders({ 'X-OctoPrint-Api-Version': '2.0.0' });
type PreferredConnector = { connector: string; parameters: Record<string, unknown> };

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  // Account

  currentUser(): Observable<CurrentUserResponse> {
    return this.http.get<CurrentUserResponse>('/api/currentuser');
  }

  login(user: string, pass: string): Observable<unknown> {
    return this.http.post('/api/login', { user, pass });
  }

  changePassword(name: string, current: string, password: string): Observable<unknown> {
    return this.http.put(`/api/access/users/${encodeURIComponent(name)}/password`, { current, password });
  }

  logout(): Observable<unknown> {
    return this.http.post('/api/logout', {});
  }

  // Printer

  getPrinter(): Observable<PrinterResponse> {
    return this.http.get<PrinterResponse>('/api/printer', { params: { exclude: 'sd' } });
  }

  sendGcode(...commands: string[]): Observable<unknown> {
    return this.http.post('/api/printer/command', { commands });
  }

  // OctoPrint itself refuses these three while a job is printing, and restores the positioning mode afterwards.

  /** Relative move in mm. Speed in mm/min. */
  jog(axes: Partial<Record<'x' | 'y' | 'z', number>>, speed: number): Observable<unknown> {
    return this.http.post('/api/printer/printhead', { command: 'jog', ...axes, speed });
  }

  home(): Observable<unknown> {
    return this.http.post('/api/printer/printhead', { command: 'home', axes: ['x', 'y', 'z'] });
  }

  /** Negative amounts retract. */
  extrude(amount: number, speed: number): Observable<unknown> {
    return this.http.post('/api/printer/tool', { command: 'extrude', amount, speed });
  }

  /** Connects with the settings saved in OctoPrint. */
  connect(): Observable<unknown> {
    return this.http.get<{ options?: { preferredConnector?: PreferredConnector | null } }>('/api/connection', { headers: V2 }).pipe(
      switchMap(({ options }) => {
        const preferred = options?.preferredConnector;
        return preferred
          ? this.http.post('/api/connection', { command: 'connect', connector: preferred.connector, parameters: preferred.parameters }, { headers: V2 })
          : this.http.post('/api/connection', { command: 'connect' });
      })
    );
  }

  disconnect(): Observable<unknown> {
    return this.http.post('/api/connection', { command: 'disconnect' });
  }

  runSystemCommand(action: 'restart' | 'reboot' | 'shutdown'): Observable<unknown> {
    return this.http.post(`/api/system/commands/core/${action}`, {});
  }

  /** Empty when the account may not read settings; callers fall back to the default stream. */
  getWebcamSettings(): Observable<WebcamSettings> {
    return this.http.get<{ webcam?: WebcamSettings }>('/api/settings').pipe(
      map((res) => res.webcam ?? {}),
      catchError(() => of({}))
    );
  }

  /** Whether the plain address opens OctoNext. Same setting as in the classic settings dialog. */
  isStartPage(): Observable<boolean> {
    return this.http.get<{ plugins?: { octonext?: { default?: boolean } } }>('/api/settings').pipe(map((res) => Boolean(res.plugins?.octonext?.default)));
  }

  setStartPage(value: boolean): Observable<unknown> {
    return this.http.post('/api/settings', { plugins: { octonext: { default: value } } });
  }

  /** The built-in camera plugin. */
  getCameraSettings(): Observable<CameraSettings> {
    return this.http.get<{ plugins?: { classicwebcam?: Partial<CameraSettings> } }>('/api/settings').pipe(
      map(({ plugins }) => {
        const c = plugins?.classicwebcam ?? {};
        return { stream: c.stream ?? '', snapshot: c.snapshot ?? '', flipH: Boolean(c.flipH), flipV: Boolean(c.flipV), rotate90: Boolean(c.rotate90) };
      })
    );
  }

  saveCameraSettings({ stream, snapshot, flipH, flipV, rotate90 }: CameraSettings): Observable<unknown> {
    return this.http.post('/api/settings', { plugins: { classicwebcam: { stream: stream.trim(), snapshot: snapshot.trim(), flipH, flipV, rotate90 } } });
  }

  // Updates

  checkUpdates(force: boolean): Observable<UpdateCheckResponse> {
    return this.http.get<UpdateCheckResponse>('/plugin/softwareupdate/check', { params: force ? { force: true } : {} });
  }

  installUpdate(id: string): Observable<unknown> {
    return this.http.post('/plugin/softwareupdate/update', { targets: [id] });
  }

  /** Whether OctoPrint answers. A refusal is an answer; 404 comes from its waiting page during startup, 5xx from a proxy. */
  isUp(): Observable<boolean> {
    return this.http.get('/api/version').pipe(
      map(() => true),
      catchError((e: HttpErrorResponse) => of(e.status === 401 || e.status === 403))
    );
  }

  // Job

  getJob(): Observable<JobResponse> {
    return this.http.get<JobResponse>('/api/job');
  }

  sendJobCommand(command: 'start' | 'cancel'): Observable<unknown> {
    return this.http.post('/api/job', { command });
  }

  setPaused(paused: boolean): Observable<unknown> {
    return this.http.post('/api/job', { command: 'pause', action: paused ? 'pause' : 'resume' });
  }

  getLayers(): Observable<{ path: string | null; ready: boolean; offsets: number[] }> {
    return this.http.get<{ path: string | null; ready: boolean; offsets: number[] }>('/api/plugin/octonext');
  }

  // Files

  getFiles(): Observable<FilesResponse> {
    return this.http.get<FilesResponse>('/api/files/local', { params: { recursive: true } });
  }

  selectFile(path: string, print: boolean): Observable<unknown> {
    return this.http.post(fileUrl(path), { command: 'select', print });
  }

  moveFile(path: string, destination: string): Observable<unknown> {
    return this.http.post(fileUrl(path), { command: 'move', destination: destination || '/' });
  }

  deleteFile(path: string): Observable<unknown> {
    return this.http.delete(fileUrl(path));
  }

  /** Answers 409 when the file exists and overwrite is false. */
  uploadFile(file: File, folder: string, overwrite: boolean): Observable<HttpEvent<unknown>> {
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('path', folder);
    if (!overwrite) form.append('noOverwrite', 'true');
    return this.http.post('/api/files/local', form, { observe: 'events', reportProgress: true });
  }

  downloadGcode(path: string): Observable<HttpEvent<string>> {
    return this.http.get('/downloads/files/local/' + encodePath(path), { responseType: 'text', observe: 'events', reportProgress: true });
  }

  /** File path -> name of its picture. */
  getThumbnails(): Observable<Record<string, string>> {
    return this.http.get<Record<string, string>>('/plugin/octonext/thumbnails');
  }

  /** Image as base64, without the data: prefix. */
  saveThumbnail(path: string, image: string): Observable<{ name: string }> {
    return this.http.post<{ name: string }>('/plugin/octonext/thumbnails', { path, image });
  }

  createFolder(name: string): Observable<unknown> {
    const form = new FormData();
    form.append('foldername', name);
    return this.http.post('/api/files/local', form);
  }

  // Timelapse

  getTimelapses(): Observable<TimelapseResponse> {
    return this.http.get<TimelapseResponse>('/api/timelapse', { params: { unrendered: true } });
  }

  setTimelapseConfig(config: TimelapseConfig): Observable<unknown> {
    return this.http.post('/api/timelapse', { ...config, save: true });
  }

  deleteTimelapse(name: string): Observable<unknown> {
    return this.http.delete(`/api/timelapse/${encodeURIComponent(name)}`);
  }

  renderTimelapse(name: string): Observable<unknown> {
    return this.http.post(`/api/timelapse/unrendered/${encodeURIComponent(name)}`, { command: 'render' });
  }

  deleteUnrendered(name: string): Observable<unknown> {
    return this.http.delete(`/api/timelapse/unrendered/${encodeURIComponent(name)}`);
  }
}

function fileUrl(path: string): string {
  return '/api/files/local/' + encodePath(path);
}

function encodePath(path: string): string {
  return path.split('/').filter(Boolean).map(encodeURIComponent).join('/');
}
