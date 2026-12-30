import { Component, computed, inject, signal } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { HEATER_LIMITS, HeatersService } from '../../core/services/heaters.service';
import { PrintGuardService } from '../../core/services/print-guard.service';
import { clamp } from '../../core/utils/format';
import { ModalService } from '../../shared/ui/modal.service';
import { CustomTargetStore } from './custom-target.store';

interface Preset { id: string; name: string; tool: number; bed: number; }

const KEY = 'octonext.preheat.userPresets';
// HARDCODED: common starting values for the three usual materials. Users add their own next to them.
const MATERIALS: Preset[] = [
  { id: 'pla', name: 'PLA', tool: 200, bed: 60 },
  { id: 'petg', name: 'PETG', tool: 235, bed: 80 },
  { id: 'abs', name: 'ABS', tool: 240, bed: 100 },
];

@Component({
  selector: 'app-preheat-card',
  template: `
    <article class="card">
      <header>
        <h2>{{ i18n.t('preheat.title') }}</h2>
        <button type="button" class="iconbtn" (click)="add()" [title]="i18n.t('preheat.add')" [attr.aria-label]="i18n.t('preheat.add')">
          <span class="material-symbols-rounded">add</span>
        </button>
      </header>
      <ul>
        @for (p of presets(); track p.id) {
          <li>
            <button type="button" class="btn full" [class.active]="p.id === selectedId()" [attr.aria-pressed]="p.id === selectedId()" [title]="i18n.t('tip.preset')" (click)="selectedId.set(p.id === selectedId() ? null : p.id)">
              <span class="name">{{ p.name }}</span>
              <span class="dim">{{ p.tool }}° / {{ p.bed }}°</span>
            </button>
            @if (isOwn(p)) {
              <button type="button" class="iconbtn danger" (click)="remove(p)" [title]="i18n.t('preheat.remove', { name: p.name })" [attr.aria-label]="i18n.t('preheat.remove', { name: p.name })">
                <span class="material-symbols-rounded">close</span>
              </button>
            }
          </li>
        }
      </ul>
      @if (!selected()) { <p class="dim">{{ i18n.t('preheat.choose') }}</p> }
      <div class="actions">
        <button type="button" class="btn" [title]="selected() ? i18n.t('preheat.apply', { name: selected()!.name }) : ''" (click)="heat(true, true)" [disabled]="heaters.disabled() || !selected()">{{ i18n.t('preheat.both') }}</button>
        <button type="button" class="btn" [title]="i18n.t('preheat.heatersOff')" (click)="cool()" [disabled]="heaters.disabled()">{{ i18n.t('preheat.cool') }}</button>
        <button type="button" class="btn" [title]="selected() ? i18n.t('temp.setHotend', { value: selected()!.tool }) : ''" (click)="heat(true, false)" [disabled]="heaters.disabled() || !selected()">{{ i18n.t('temp.hotend') }}</button>
        <button type="button" class="btn" [title]="selected() ? i18n.t('temp.setBed', { value: selected()!.bed }) : ''" (click)="heat(false, true)" [disabled]="heaters.disabled() || !selected()">{{ i18n.t('temp.bed') }}</button>
      </div>
    </article>
  `,
  styles: `
    .card { height: 100%; }
    ul { display: grid; gap: 0.4rem; margin: 0; padding: 0; list-style: none; }
    li { display: flex; gap: 0.4rem; }
    li .btn { justify-content: space-between; min-width: 0; }
    .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    li .dim { white-space: nowrap; }
    p { margin: 0; }
    .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem; margin-top: auto; }
    .actions .btn { padding-inline: 0.4rem; }
  `,
})
export class PreheatCardComponent {
  protected readonly heaters = inject(HeatersService);
  private readonly guard = inject(PrintGuardService);
  private readonly modal = inject(ModalService);
  private readonly custom = inject(CustomTargetStore);
  protected readonly i18n = inject(I18nService);

  private readonly own = signal<Preset[]>(loadPresets());
  protected readonly selectedId = signal<string | null>(null);
  protected readonly presets = computed<Preset[]>(() => [
    { id: 'custom', name: this.i18n.t('preheat.custom'), ...this.custom.targets() },
    ...MATERIALS,
    ...this.own(),
  ]);
  protected readonly selected = computed(() => this.presets().find((p) => p.id === this.selectedId()));

  protected isOwn(p: Preset) { return this.own().includes(p); }

  protected heat(tool: boolean, bed: boolean) {
    const p = this.selected();
    if (!p) return;
    void this.heaters.apply(p.name, { ...(tool && { tool: p.tool }), ...(bed && { bed: p.bed }) });
  }

  protected async cool() {
    const title = this.i18n.t('preheat.cool');
    const ok = this.guard.jobInProgress() || (await this.modal.confirm({ title, body: this.i18n.t('preheat.coolBody'), confirmText: title }));
    if (!ok) return;
    this.selectedId.set(null);
    void this.heaters.allOff();
  }

  protected async add() {
    const { tool, bed } = this.custom.targets();
    const result = await this.modal.preset({ title: this.i18n.t('preheat.add'), body: this.i18n.t('preheat.addBody'), tool, bed });
    if (!result) return;
    const preset = { id: `u-${Date.now()}`, ...result };
    this.save([...this.own(), preset]);
    this.selectedId.set(preset.id);
  }

  protected remove(p: Preset) {
    this.save(this.own().filter((x) => x.id !== p.id));
  }

  private save(list: Preset[]) {
    this.own.set(list);
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch {
      // storage blocked: kept until reload
    }
  }
}

function loadPresets(): Preset[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(list)) return [];
    return list.filter((p): p is Preset => typeof p?.id === 'string' && typeof p.name === 'string' && Number.isFinite(p.tool) && Number.isFinite(p.bed))
      .map((p) => ({ ...p, tool: clamp(p.tool, 0, HEATER_LIMITS.tool), bed: clamp(p.bed, 0, HEATER_LIMITS.bed) }));
  } catch {
    return [];
  }
}
