import { Injectable, signal } from '@angular/core';

export interface ConfirmOptions {
  title: string;
  body?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}
export interface PromptOptions extends ConfirmOptions { label: string; password?: boolean; }
export interface PresetOptions extends ConfirmOptions { tool: number; bed: number; }
export interface PresetResult { name: string; tool: number; bed: number; }
export interface ChooseOptions extends ConfirmOptions { options: { value: string; label: string }[]; }

export type ModalState =
  | ({ kind: 'confirm'; resolve: (v: true | null) => void } & ConfirmOptions)
  | ({ kind: 'prompt'; resolve: (v: string | null) => void } & PromptOptions)
  | ({ kind: 'choose'; resolve: (v: string | null) => void } & ChooseOptions)
  | ({ kind: 'preset'; resolve: (v: PresetResult | null) => void } & PresetOptions);

/** One dialog at a time. Every method resolves to null (false for confirm) when the user closes it. */
@Injectable({ providedIn: 'root' })
export class ModalService {
  readonly state = signal<ModalState | null>(null);

  async confirm(o: ConfirmOptions): Promise<boolean> {
    return (await this.open<true>((resolve) => ({ kind: 'confirm', ...o, resolve }))) === true;
  }

  prompt(o: PromptOptions) { return this.open<string>((resolve) => ({ kind: 'prompt', ...o, resolve })); }
  choose(o: ChooseOptions) { return this.open<string>((resolve) => ({ kind: 'choose', ...o, resolve })); }
  preset(o: PresetOptions) { return this.open<PresetResult>((resolve) => ({ kind: 'preset', ...o, resolve })); }

  close() {
    const s = this.state();
    this.state.set(null);
    s?.resolve(null);
  }

  private open<T>(make: (resolve: (v: T | null) => void) => ModalState): Promise<T | null> {
    this.close(); // a dialog that is replaced counts as cancelled
    return new Promise((resolve) => {
      this.state.set(make((v) => {
        this.state.set(null);
        resolve(v);
      }));
    });
  }
}
