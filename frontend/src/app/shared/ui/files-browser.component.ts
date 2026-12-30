import { Component, OnInit, computed, effect, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { TranslationKey } from '../../core/i18n/en';
import { I18nService } from '../../core/i18n/i18n.service';
import { OctoprintFile } from '../../core/models/files.model';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { PrintGuardService } from '../../core/services/print-guard.service';
import { ThumbnailService } from '../../core/services/thumbnail.service';
import { UploadService } from '../../core/services/upload.service';
import { PrinterStore } from '../../core/state/printer.store';
import { Row, SortKey, flattenFiles, folderPaths, searchRows, treeRows } from '../../core/utils/files';
import { FileRowComponent } from './file-row.component';
import { ModalService } from './modal.service';
import { UploadProgressComponent } from './upload-progress.component';

const PAGE = 30;
const DRAG_TYPE = 'application/x-octonext-path';
const GCODE = /\.(gcode|gco|g)$/i;

@Component({
  selector: 'app-files-browser',
  imports: [FormsModule, FileRowComponent, UploadProgressComponent],
  template: `
    <section class="card" [class.over]="dropFolder() === ''" (dragover)="onDragOver($event, '')" (dragleave)="dropFolder.set(null)" (drop)="onDrop($event, '')">
      <header>
        <h2>{{ i18n.t('files.title') }} <span class="badge" [title]="i18n.t('files.count', { count: count() })">{{ count() }}</span></h2>
        <div class="tools">
          <input id="file-search" class="input search" type="search" maxlength="100" [placeholder]="i18n.t('files.search') + ' (K)'" aria-keyshortcuts="K" [attr.aria-label]="i18n.t('files.search')" [ngModel]="query()" (ngModelChange)="query.set($event)" />
          <select class="input sort" [attr.aria-label]="i18n.t('files.sort')" [ngModel]="sort()" (ngModelChange)="sort.set($event)">
            @for (s of sorts; track s.key) { <option [value]="s.key">{{ i18n.t(s.label) }}</option> }
          </select>
          <button type="button" class="iconbtn" (click)="load()" [disabled]="busy()" [title]="i18n.t('common.refresh')" [attr.aria-label]="i18n.t('common.refresh')">
            <span class="material-symbols-rounded">refresh</span>
          </button>
          <button type="button" class="btn" (click)="newFolder()" [disabled]="busy() || !auth.can('FILES_UPLOAD')">
            <span class="material-symbols-rounded" aria-hidden="true">create_new_folder</span>{{ i18n.t('files.newFolder') }}
          </button>
          <button type="button" class="btn primary" [title]="i18n.t('tip.upload')" (click)="picker.click()" [disabled]="uploads.progress() || !auth.can('FILES_UPLOAD')">
            <span class="material-symbols-rounded" aria-hidden="true">cloud_upload</span>{{ i18n.t('files.upload') }}
          </button>
          <input #picker type="file" hidden multiple accept=".gcode,.gco,.g" (change)="onPicked(picker)" />
        </div>
      </header>

      <app-upload-progress />

      @if (rows().length) {
        <ul>
          @for (row of rows(); track row.kind + row.path) {
            <li [class.over]="row.kind === 'folder' && dropFolder() === row.path" [style.padding-left.px]="row.depth * 22"
              [draggable]="row.kind === 'file'" (dragstart)="onDragStart($event, row)"
              (dragover)="row.kind === 'folder' && onDragOver($event, row.path)" (drop)="row.kind === 'folder' && onDrop($event, row.path)">
              <app-file-row [row]="row" [busy]="busy()" [locked]="guard.jobInProgress() || !store.operational()" [current]="row.kind === 'file' && store.job()?.file?.origin === 'local' && store.job()?.file?.path === row.path"
                (toggled)="toggle(row.path)" (selected)="select(row)" (printed)="print(row)" (moved)="move(row)" (removed)="remove(row)" />
            </li>
          }
        </ul>
        @if (hidden() > 0) {
          <button type="button" class="btn full" (click)="limit.set(limit() + page)">{{ i18n.t('files.more', { count: hidden() }) }}</button>
        }
      } @else if (!busy()) {
        <div class="empty">
          <span class="material-symbols-rounded" aria-hidden="true">cloud_upload</span>
          <strong>{{ i18n.t(query() ? 'files.noMatch' : 'files.dropHere') }}</strong>
          <span>{{ i18n.t(query() ? 'files.noMatchHint' : 'files.dropHint') }}</span>
        </div>
      }
    </section>
  `,
  styles: `
    .over { outline: 2px dashed var(--accent); outline-offset: -2px; border-radius: var(--radius-sm); }
    .tools { display: flex; flex: 1; flex-wrap: wrap; justify-content: flex-end; gap: 0.4rem; }
    .search { flex: 1 1 180px; width: auto; max-width: 320px; }
    .sort { width: auto; }
    ul { display: grid; gap: 0.35rem; margin: 0; padding: 0; list-style: none; }
    @media (max-width: 720px) {
      .tools { flex-basis: 100%; }
      .search { flex-basis: 100%; max-width: none; }
      .tools .btn { flex: 1; padding-inline: 0.5rem; }
    }
  `,
})
export class FilesBrowserComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);
  private readonly modal = inject(ModalService);
  protected readonly auth = inject(AuthService);
  protected readonly guard = inject(PrintGuardService);
  protected readonly i18n = inject(I18nService);
  protected readonly store = inject(PrinterStore);
  private readonly thumbnails = inject(ThumbnailService);
  protected readonly uploads = inject(UploadService);
  readonly filesChange = output<OctoprintFile[]>();

  protected readonly page = PAGE;
  protected readonly sorts: { key: SortKey; label: TranslationKey }[] = [
    { key: 'date', label: 'files.sortDate' }, { key: 'name', label: 'files.sortName' },
    { key: 'size', label: 'files.sortSize' }, { key: 'time', label: 'files.sortTime' },
  ];
  protected readonly busy = signal(false);
  protected readonly query = signal('');
  protected readonly sort = signal<SortKey>('date');
  protected readonly limit = signal(PAGE);
  /** Folder under the pointer while dragging; '' is the library itself. */
  protected readonly dropFolder = signal<string | null>(null);
  private readonly files = signal<OctoprintFile[]>([]);
  private readonly expanded = signal<ReadonlySet<string>>(new Set());

  protected readonly count = computed(() => flattenFiles(this.files()).length);
  private readonly allRows = computed(() => {
    const q = this.query().trim();
    return q ? searchRows(this.files(), q, this.sort()) : treeRows(this.files(), this.expanded(), this.sort());
  });
  protected readonly rows = computed(() => this.allRows().slice(0, this.limit()));
  protected readonly hidden = computed(() => this.allRows().length - this.rows().length);

  constructor() {
    effect(() => this.thumbnails.want(this.rows().flatMap((r) => (r.kind === 'file' ? [r.data] : []))));
  }

  ngOnInit() { this.load(); }

  protected load() {
    this.busy.set(true);
    this.api.getFiles().pipe(finalize(() => this.busy.set(false))).subscribe({
      next: ({ files = [] }) => {
        this.files.set(files);
        this.filesChange.emit(files);
        this.thumbnails.refresh();
      },
      error: () => this.feedback.error(this.i18n.t('files.loadFailed')),
    });
  }

  protected toggle(path: string) {
    this.expanded.update((set) => {
      const next = new Set(set);
      if (!next.delete(path)) next.add(path);
      return next;
    });
  }

  protected select(row: Row) {
    this.run(this.api.selectFile(row.path, false), this.i18n.t('files.selected', { name: row.name }), false);
  }

  protected async print(row: Row) {
    const ok = await this.modal.confirm({ title: this.i18n.t('job.startTitle'), body: this.i18n.t('job.startBody', { name: row.name }), confirmText: this.i18n.t('job.print') });
    if (ok) this.run(this.api.selectFile(row.path, true), this.i18n.t('job.started'), false);
  }

  protected async remove(row: Row) {
    const folder = row.kind === 'folder';
    const ok = await this.modal.confirm({
      title: this.i18n.t(folder ? 'files.deleteFolderTitle' : 'files.deleteTitle'),
      body: this.i18n.t(folder ? 'files.deleteFolderBody' : 'files.deleteBody', { name: row.name }),
      confirmText: this.i18n.t('common.delete'),
      danger: true,
    });
    if (ok) this.run(this.api.deleteFile(row.path), this.i18n.t('files.deleted', { name: row.name }));
  }

  protected async newFolder() {
    const label = this.i18n.t('files.newFolder');
    const name = await this.modal.prompt({ title: label, label: this.i18n.t('files.newFolderBody'), confirmText: this.i18n.t('common.save') });
    if (name) this.run(this.api.createFolder(name));
  }

  protected async onPicked(picker: HTMLInputElement) {
    const files = this.accepted([...(picker.files ?? [])]);
    picker.value = '';
    if (!files.length) return;
    const folder = await this.chooseFolder(this.i18n.t('files.destTitle'), this.i18n.t('files.upload'));
    if (folder !== null) await this.upload(files, folder);
  }

  protected onDragStart(e: DragEvent, row: Row) {
    e.dataTransfer?.setData(DRAG_TYPE, row.path);
  }

  protected onDragOver(e: DragEvent, folder: string) {
    const types = e.dataTransfer?.types ?? [];
    if (!types.includes('Files') && !types.includes(DRAG_TYPE)) return;
    e.preventDefault();
    e.stopPropagation();
    this.dropFolder.set(folder);
  }

  protected onDrop(e: DragEvent, folder: string) {
    e.preventDefault();
    e.stopPropagation();
    this.dropFolder.set(null);
    const source = e.dataTransfer?.getData(DRAG_TYPE);
    if (source) {
      this.moveTo(source, folder);
      return;
    }
    void this.upload(this.accepted([...(e.dataTransfer?.files ?? [])]), folder);
  }

  // Same as dragging, for keyboards and touch screens.
  protected async move(row: Row) {
    const title = this.i18n.t('files.move');
    const folder = await this.chooseFolder(title, title);
    if (folder !== null) this.moveTo(row.path, folder);
  }

  private moveTo(path: string, folder: string) {
    const parent = path.split('/').slice(0, -1).join('/');
    if (parent !== folder) this.run(this.api.moveFile(path, folder), this.i18n.t('files.moved', { folder: folder || this.i18n.t('files.root') }));
  }

  /** null when cancelled, '' for the library itself. Does not ask when there are no folders. */
  private async chooseFolder(title: string, confirmText: string): Promise<string | null> {
    const folders = folderPaths(this.files());
    if (!folders.length) return '';
    return this.modal.choose({ title, confirmText, options: [{ value: '', label: this.i18n.t('files.root') }, ...folders.map((f) => ({ value: f, label: f }))] });
  }

  private accepted(files: File[]): File[] {
    const good = files.filter((f) => GCODE.test(f.name));
    if (good.length < files.length) this.feedback.error(this.i18n.t('files.wrongType'));
    return good;
  }

  private async upload(files: File[], folder: string) {
    if (!files.length || !this.auth.can('FILES_UPLOAD')) return;
    await this.uploads.upload(files, folder);
    this.load();
  }

  private run(request: Observable<unknown>, done?: string, reload = true) {
    this.busy.set(true);
    request.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => {
        if (done) this.feedback.info(done);
        if (reload) this.load();
      },
      error: () => this.feedback.error(this.i18n.t('common.failed')),
    });
  }
}
