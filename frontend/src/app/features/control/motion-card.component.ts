import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '../../core/i18n/i18n.service';
import { Axis, GcodeService, tickDistance } from '../../core/services/gcode.service';
import { PrintGuardService } from '../../core/services/print-guard.service';
import { clamp } from '../../core/utils/format';
import { JoystickPadComponent, JoystickVector } from '../../shared/ui/joystick-pad.component';
import { ModalService } from '../../shared/ui/modal.service';
import { ZSliderComponent } from '../../shared/ui/z-slider.component';

const SPEED: Record<Axis, number> = { x: 3000, y: 3000, z: 900 };
const STICK_SPEED = 4500;
const TICK_MS = 220;

@Component({
  selector: 'app-motion-card',
  imports: [FormsModule, JoystickPadComponent, ZSliderComponent],
  template: `
    <article class="card">
      <header>
        <h2>{{ i18n.t('control.motion') }}</h2>
        <div class="row" role="group">
          <button type="button" class="chip" [class.active]="!joystick()" [attr.aria-pressed]="!joystick()" (click)="joystick.set(false)">{{ i18n.t('control.buttons') }}</button>
          <button type="button" class="chip" [class.active]="joystick()" [attr.aria-pressed]="joystick()" (click)="joystick.set(true)">{{ i18n.t('control.joystick') }}</button>
        </div>
      </header>

      @if (joystick()) {
        <div class="sticks">
          <app-joystick-pad [disabled]="gcode.locked()" [intervalMs]="tickMs" (tick)="onXY($event)" />
          <app-z-slider [disabled]="gcode.locked()" [intervalMs]="tickMs" (tick)="onZ($event)" />
        </div>
        <p class="dim">{{ i18n.t('control.joystickHint') }}</p>
      } @else {
        <div class="jog">
          @for (b of buttons; track b.area) {
            <button type="button" class="iconbtn" [style.grid-area]="b.area" (click)="jog(b.axis, b.sign)" [disabled]="gcode.disabled()"
              [title]="i18n.t('control.move', { axis: b.label })" [attr.aria-label]="i18n.t('control.move', { axis: b.label })">
              <span class="material-symbols-rounded">{{ b.icon }}</span>
            </button>
          }
          <button type="button" class="iconbtn" style="grid-area: h" (click)="gcode.home()" [disabled]="gcode.disabled()" [title]="i18n.t('control.home')" [attr.aria-label]="i18n.t('control.home')">
            <span class="material-symbols-rounded">home_pin</span>
          </button>
          <span class="dim z" aria-hidden="true">Z</span>
        </div>
      }

      <div class="row wrap">
        <label class="field step">
          <span>{{ i18n.t('control.step') }}</span>
          <input class="input" type="number" min="0.1" max="100" step="0.1" [ngModel]="step()" (ngModelChange)="step.set($event)" />
        </label>
        @for (s of [0.1, 1, 10, 50]; track s) {
          <button type="button" class="chip" [class.active]="step() === s" (click)="step.set(s)">{{ s }}</button>
        }
      </div>
      <button type="button" class="btn danger" [title]="i18n.t('tip.motorsOff')" (click)="motorsOff()" [disabled]="gcode.disabled()">{{ i18n.t('control.motorsOff') }}</button>
    </article>
  `,
  styles: `
    .jog {
      display: grid;
      grid-template: '. yp . . zp' 56px 'xm h xp . z' 56px '. ym . . zm' 56px / 56px 56px 56px 12px 56px;
      gap: 6px;
      justify-content: center;
    }
    .jog .iconbtn { width: 56px; height: 56px; border-radius: 14px; }
    .z { grid-area: z; place-self: center; }
    .sticks { display: flex; justify-content: center; gap: 1rem; min-height: 240px; }
    p { margin: 0; text-align: center; }
    .wrap { flex-wrap: wrap; align-items: flex-end; }
    .step { flex: 1; min-width: 110px; }
  `,
})
export class MotionCardComponent {
  private readonly modal = inject(ModalService);
  protected readonly gcode = inject(GcodeService);
  private readonly guard = inject(PrintGuardService);
  protected readonly i18n = inject(I18nService);

  protected readonly joystick = signal(false);
  protected readonly step = signal<number | null>(10);
  protected readonly buttons: { area: string; axis: Axis; label: string; sign: 1 | -1; icon: string }[] = [
    { area: 'yp', axis: 'y', label: 'Y+', sign: 1, icon: 'arrow_upward' },
    { area: 'xm', axis: 'x', label: 'X-', sign: -1, icon: 'arrow_back' },
    { area: 'xp', axis: 'x', label: 'X+', sign: 1, icon: 'arrow_forward' },
    { area: 'ym', axis: 'y', label: 'Y-', sign: -1, icon: 'arrow_downward' },
    { area: 'zp', axis: 'z', label: 'Z+', sign: 1, icon: 'expand_less' },
    { area: 'zm', axis: 'z', label: 'Z-', sign: -1, icon: 'expand_more' },
  ];

  protected readonly tickMs = TICK_MS;
  private distance() { return clamp(this.step(), 0.1, 100); }

  protected jog(axis: Axis, sign: number) {
    this.gcode.move({ [axis]: sign * this.distance() }, SPEED[axis]);
  }

  // Down on the screen is towards the front of the printer.
  protected onXY(v: JoystickVector) {
    const along = (deflection: number) => tickDistance(deflection, this.distance(), STICK_SPEED, TICK_MS);
    this.gcode.move({ x: along(v.x), y: along(-v.y) }, STICK_SPEED);
  }

  protected onZ(deflection: number) {
    this.gcode.move({ z: tickDistance(deflection, this.distance(), SPEED.z, TICK_MS) }, SPEED.z);
  }

  protected async motorsOff() {
    const title = this.i18n.t('control.motorsOff');
    if (this.guard.jobInProgress() || await this.modal.confirm({ title, body: this.i18n.t('control.motorsOffBody'), confirmText: title, danger: true })) void this.gcode.motorsOff();
  }
}
