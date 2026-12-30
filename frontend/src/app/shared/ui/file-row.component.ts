import { Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { AuthService } from '../../core/services/auth.service';
import { ModelDialogService } from '../../core/services/model-dialog.service';
import { ThumbnailService, version } from '../../core/services/thumbnail.service';
import { FileRow, Row, printTimeOf } from '../../core/utils/files';
import { formatBytes, formatShort } from '../../core/utils/format';

@Component({
  selector: 'app-file-row',
  template: `
    @if (row(); as r) {
      <div class="line" [class.folder]="r.kind === 'folder'" [class.current]="current()">
        @if (r.kind === 'folder') {
          <button type="button" class="name" (click)="toggled.emit()" [attr.aria-expanded]="r.expanded">
            <span class="material-symbols-rounded" aria-hidden="true">{{ r.expanded ? 'folder_open' : 'folder' }}</span>
            <span>{{ r.name }}</span>
            <span class="dim">{{ i18n.t('files.count', { count: r.childCount }) }}</span>
          </button>
        } @else {
          <button type="button" class="thumb" (click)="show(r)" [title]="i18n.t('model.open')" [attr.aria-label]="i18n.t('model.open') + ': ' + r.name">
            @if (thumbnails.url(r.path); as url) { <img [src]="url" alt="" loading="lazy" /> } @else { <span class="material-symbols-rounded" aria-hidden="true">view_in_ar</span> }
          </button>
          <button type="button" class="info" (click)="selected.emit()" [disabled]="busy() || locked() || !auth.can('FILES_SELECT')" [title]="i18n.t('files.select')">
            <span class="title">{{ r.name }}</span>
            @if (thumbnails.damaged().has(r.path)) { <span class="bad">{{ i18n.t('model.unreadable') }}</span> }
            <span class="meta dim">
              <span>{{ size() }}</span>
              @if (time(); as t) { <span [class.measured]="t.measured">{{ t.text }} ({{ i18n.t(t.measured ? 'files.measured' : 'files.estimated') }})</span> }
              @if (r.data.date; as d) { <span>{{ i18n.t('files.uploaded') }}: {{ i18n.dateTime(d * 1000) }}</span> }
              @if (r.data.prints?.last?.date; as d) { <span>{{ i18n.t('files.lastPrinted') }}: {{ i18n.dateTime(d * 1000) }}</span> }
            </span>
          </button>
        }
        <div class="row">
          @if (r.kind === 'file') {
            <button type="button" class="iconbtn" (click)="selected.emit()" [disabled]="busy() || locked() || !auth.can('FILES_SELECT')" [title]="i18n.t('files.select')" [attr.aria-label]="i18n.t('files.select') + ': ' + r.name">
              <span class="material-symbols-rounded">playlist_add</span>
            </button>
            <button type="button" class="btn primary" [title]="i18n.t('tip.print')" (click)="printed.emit()" [disabled]="busy() || locked() || !auth.can('PRINT')">
              <span class="material-symbols-rounded" aria-hidden="true">play_arrow</span>{{ i18n.t('job.print') }}
            </button>
            <button type="button" class="iconbtn" (click)="moved.emit()" [disabled]="busy() || !auth.can('FILES_UPLOAD')" [title]="i18n.t('files.move')" [attr.aria-label]="i18n.t('files.move') + ': ' + r.name">
              <span class="material-symbols-rounded">drive_file_move</span>
            </button>
          }
          <button type="button" class="iconbtn danger" (click)="removed.emit()" [disabled]="busy() || !auth.can('FILES_DELETE')" [title]="i18n.t('common.delete')" [attr.aria-label]="i18n.t('common.delete') + ': ' + r.name">
            <span class="material-symbols-rounded">delete</span>
          </button>
        </div>
      </div>
    }
  `,
  styles: `
    .line { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0.6rem; padding: 0.5rem 0.6rem 0.5rem 0.8rem; border: 1px solid var(--border); border-radius: var(--radius-sm); background: rgb(var(--inset) / 0.4); }
    .line:not(.folder) { grid-template-columns: auto minmax(0, 1fr) auto; padding-left: 0.5rem; }
    .thumb { display: grid; place-items: center; width: 72px; height: 54px; border-radius: 8px; background: radial-gradient(circle at 50% 40%, var(--stage-0), var(--stage-1)); color: var(--on-bg-dim); padding: 0; border: 0; cursor: pointer; }
    .thumb img { width: 100%; height: 100%; object-fit: contain; }
    .bad { color: var(--red-text); font-size: 0.82rem; font-weight: 600; }
    .line:hover { border-color: rgb(var(--cyan) / 0.35); }
    .name { display: flex; align-items: center; gap: 0.6rem; min-height: 40px; min-width: 0; padding: 0; border: 0; background: none; color: inherit; font-size: 0.95rem; font-weight: 500; text-align: left; cursor: pointer; }
    .name .material-symbols-rounded { color: var(--accent); }
    .line.current { border-color: rgb(var(--cyan) / 0.55); background: rgb(var(--cyan) / 0.08); }
    .info { display: grid; gap: 0.15rem; min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
    .info:disabled { cursor: default; }
    .title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
    .meta { display: flex; flex-wrap: wrap; gap: 0 0.9rem; font-size: 0.78rem; }
    .measured { color: var(--good); }
    @media (max-width: 720px) {
      .line:not(.folder) { grid-template-columns: auto minmax(0, 1fr); }
      .line:not(.folder) .row { grid-column: 1 / -1; }
      .title { white-space: normal; overflow-wrap: anywhere; }
      .row .btn { flex: 1; }
    }
  `,
})
export class FileRowComponent {
  protected readonly auth = inject(AuthService);
  protected readonly i18n = inject(I18nService);
  private readonly dialog = inject(ModelDialogService);
  protected readonly thumbnails = inject(ThumbnailService);
  readonly row = input.required<Row>();
  readonly busy = input(false);
  /** Selecting and printing are not possible, e.g. during a print. */
  readonly locked = input(false);
  /** This file is loaded at the top. */
  readonly current = input(false);
  readonly toggled = output<void>();
  readonly selected = output<void>();
  readonly printed = output<void>();
  readonly moved = output<void>();
  readonly removed = output<void>();

  protected show(r: FileRow) {
    this.dialog.file.set({ path: r.path, name: r.name, version: version(r.data) });
  }

  protected readonly size = computed(() => { const r = this.row(); return r.kind === 'file' ? formatBytes(r.data.size) : ''; });
  protected readonly time = computed(() => {
    const r = this.row();
    const t = r.kind === 'file' ? printTimeOf(r.data) : null;
    return t && { text: formatShort(t.seconds), measured: t.measured };
  });
}
