import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideDynamicIcon } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';

import type { PesoResponse } from '@core/models';
import { SeguimientoService } from '@core/services/seguimiento.service';
import { aApiError } from '@core/util/api-error';
import { hoyLocal, sumarDias } from '@core/util/fechas';
import { aplicarErroresServidor } from '@core/util/formularios';
import { fechaNoFutura } from '@core/util/validadores';
import { formatearFecha, formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import { NsFormFieldComponent } from '@shared/ui/form/form-field.component';
import { NsInputDirective } from '@shared/ui/form/input.directive';
import { NsQuantityInputComponent } from '@shared/ui/form/quantity-input.component';
import { NsPanelMarcaComponent } from '@shared/ui/overlay/panel-marca.component';

export interface DatosRegistrarPeso {
  /** Último peso conocido, para empezar desde él (p. ej. el del perfil). */
  pesoKg?: number | null;
}

/**
 * Registrar un pesaje (DESIGN.md §7.18 y «Mi perfil»): panel de marca con el peso en kg con un
 * decimal (30–250) y su diferencia con el peso actual, y la fecha (hoy por defecto, no futura) con
 * los atajos Hoy · Ayer. Se abre con tamaño sm (bottom sheet en móvil):
 *
 *   const ref = dialogos.open<RegistrarPesoDialogComponent, PesoResponse, DatosRegistrarPeso>(
 *     RegistrarPesoDialogComponent, { titulo: 'Registrar peso', size: 'sm', data: { pesoKg: 71.4 } });
 *   ref.closed.subscribe((pesaje) => …);   // PesoResponse, o undefined si se cancela
 *
 * Al guardar muestra el toast "Peso guardado". Si ya hay un pesaje ese día, el backend lo sustituye.
 */
@Component({
  selector: 'app-registrar-peso-dialog',
  imports: [
    ReactiveFormsModule,
    LucideDynamicIcon,
    NsAlertComponent,
    NsButtonComponent,
    NsFormFieldComponent,
    NsInputDirective,
    NsPanelMarcaComponent,
    NsQuantityInputComponent,
  ],
  template: `
    <ns-panel-marca
      icono="scale"
      overline="Seguimiento"
      subtitulo="Si es tu pesaje más reciente, recalculamos tus objetivos."
      [cierreDeshabilitado]="enviando()"
    >
      <form class="ns-peso" [id]="idFormulario" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
        @if (error(); as error) {
          <ns-alert type="error">{{ error }}</ns-alert>
        }

        <section class="ns-peso__bloque ns-peso__bloque--destacado">
          <ns-form-field label="Peso" hint="Entre 30 y 250 kg, con un decimal." obligatorio>
            <ns-quantity-input formControlName="pesoKg" [min]="30" [max]="250" [step]="0.1" [decimales]="1" unit="kg" />
          </ns-form-field>
          @if (diferencia(); as d) {
            <p class="ns-peso__diferencia" [attr.data-signo]="d.signo">
              <svg [lucideIcon]="d.icono" [size]="14" aria-hidden="true"></svg>
              {{ d.texto }}
            </p>
          }
        </section>

        <section class="ns-peso__bloque">
          <ns-form-field label="Fecha" hint="Si ese día ya tienes un pesaje, lo sustituye." obligatorio>
            <input nsInput type="date" formControlName="fecha" [max]="hoy" />
          </ns-form-field>
          <div class="ns-peso__atajos" role="group" aria-label="Atajos de fecha">
            @for (a of atajos; track a.fecha) {
              <button
                type="button"
                class="ns-peso__atajo"
                [class.ns-peso__atajo--activo]="fecha() === a.fecha"
                [attr.aria-pressed]="fecha() === a.fecha"
                (click)="elegirFecha(a.fecha)"
              >
                {{ a.etiqueta }}
              </button>
            }
          </div>
        </section>
      </form>
      <button nsPanelPie nsButton type="button" variant="secondary" [disabled]="enviando()" (click)="ref.close()">
        Cancelar
      </button>
      <button nsPanelPie nsButton type="submit" icon="check" [attr.form]="idFormulario" [loading]="enviando()">
        Guardar peso
      </button>
    </ns-panel-marca>
  `,
  styles: `
    .ns-peso {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-3);
    }
    .ns-peso__bloque {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-3);
      padding: var(--ns-space-4);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      background: rgba(9, 34, 23, 0.55);
    }
    .ns-peso__bloque--destacado {
      border-color: var(--ns-brand-border);
      background: linear-gradient(180deg, rgba(50, 213, 131, 0.08), rgba(9, 34, 23, 0.55) 70%);
    }
    .ns-peso__diferencia {
      display: inline-flex;
      align-self: flex-start;
      align-items: center;
      gap: 6px;
      margin: 0;
      padding: 4px 10px;
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-full);
      color: var(--ns-text-secondary);
      font: 600 0.75rem/1rem var(--ns-font-body);
    }
    .ns-peso__diferencia[data-signo='baja'],
    .ns-peso__diferencia[data-signo='sube'] {
      border-color: var(--ns-brand-border);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
    .ns-peso__atajos {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--ns-space-2);
    }
    .ns-peso__atajo {
      height: 40px;
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-full);
      background: transparent;
      color: var(--ns-text-secondary);
      font: 600 0.8125rem/1 var(--ns-font-body);
      cursor: pointer;
      &:hover:not(.ns-peso__atajo--activo) {
        border-color: var(--ns-brand-border);
        color: var(--ns-text);
      }
      &:focus-visible {
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: 2px;
      }
    }
    .ns-peso__atajo--activo {
      border-color: var(--ns-brand);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrarPesoDialogComponent {
  protected readonly ref = inject<DialogRef<PesoResponse>>(DialogRef);
  private readonly datos = inject<DatosRegistrarPeso | null>(DIALOG_DATA, { optional: true });
  private readonly seguimiento = inject(SeguimientoService);
  private readonly toasts = inject(NsToastService);

  protected readonly idFormulario = 'ns-registrar-peso';
  protected readonly hoy = hoyLocal();

  protected readonly form = new FormGroup({
    fecha: new FormControl(this.hoy, { nonNullable: true, validators: [Validators.required, fechaNoFutura()] }),
    pesoKg: new FormControl<number | null>(this.datos?.pesoKg ?? null, [
      Validators.required,
      Validators.min(30),
      Validators.max(250),
    ]),
  });

  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly atajos = [
    { etiqueta: 'Hoy', fecha: this.hoy },
    { etiqueta: 'Ayer', fecha: sumarDias(this.hoy, -1) },
  ];
  private readonly valor = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly fecha = computed(() => this.valor().fecha);

  /** Diferencia con el peso conocido (el del perfil), si lo hay y el nuevo es válido. */
  protected readonly diferencia = computed(() => {
    const anterior = this.datos?.pesoKg;
    const nuevo = Number(this.valor().pesoKg);
    if (anterior == null || this.valor().pesoKg == null || !Number.isFinite(nuevo) || nuevo < 30 || nuevo > 250) {
      return null;
    }
    const delta = Math.round((nuevo - anterior) * 10) / 10;
    const base = `${formatearNumero(anterior, 1)} kg`;
    if (delta === 0) return { signo: 'igual', icono: 'minus', texto: `Igual que tu peso actual (${base})` };
    const cifra = `${delta > 0 ? '+' : '−'}${formatearNumero(Math.abs(delta), 1)} kg`;
    return {
      signo: delta > 0 ? 'sube' : 'baja',
      icono: delta > 0 ? 'arrow-up' : 'arrow-down',
      texto: `${cifra} respecto a tu peso actual (${base})`,
    };
  });

  protected elegirFecha(fecha: string): void {
    this.form.controls.fecha.setValue(fecha);
    this.form.controls.fecha.markAsDirty();
  }

  protected async guardar(): Promise<void> {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { fecha, pesoKg } = this.form.getRawValue();
    this.enviando.set(true);
    this.error.set(null);
    try {
      // Un decimal: el campo ya redondea al salir, pero puede enviarse sin haber salido de él.
      const pesaje = await firstValueFrom(
        this.seguimiento.registrarPeso({ fecha, pesoKg: Math.round(Number(pesoKg) * 10) / 10 }),
      );
      this.toasts.exito(
        'Peso guardado',
        `${formatearNumero(pesaje.pesoKg, 1)} kg el ${formatearFecha(pesaje.fecha, 'larga')}.`,
      );
      this.ref.close(pesaje);
    } catch (e) {
      const error = aApiError(e);
      if (error.status === 400 && aplicarErroresServidor(this.form, error)) return;
      this.error.set(error.detalle);
    } finally {
      this.enviando.set(false);
    }
  }
}
