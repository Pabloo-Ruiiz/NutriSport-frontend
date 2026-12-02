import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideDynamicIcon } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';

import type { ObjetivosResponse } from '@core/models';
import { PerfilService } from '@core/services/perfil.service';
import { aApiError } from '@core/util/api-error';
import { aplicarErroresServidor } from '@core/util/formularios';
import { formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsFormFieldComponent } from '@shared/ui/form/form-field.component';
import { NsQuantityInputComponent } from '@shared/ui/form/quantity-input.component';
import { NsPanelMarcaComponent } from '@shared/ui/overlay/panel-marca.component';

/** kcal por gramo de cada macro. */
const KCAL_G = { proteina: 4, hidratos: 4, grasa: 9 } as const;

/**
 * Objetivos manuales (NutriSport_API.md §6 Perfil, PUT /perfil/objetivos): kcal y gramos de cada
 * macro con los límites de §8, en un panel de marca con cada cifra en su tarjeta (color de su dato).
 * Muestra en vivo cuánta energía suman los macros. Se cierra con el
 * ObjetivosResponse de la respuesta (con sus avisos, que no bloquean) o con undefined al cancelar.
 *
 *   dialogos.open(ObjetivosManualesDialogComponent, { titulo: 'Ajustar objetivos', data: objetivos })
 */
@Component({
  selector: 'app-objetivos-manuales-dialog',
  imports: [
    ReactiveFormsModule,
    LucideDynamicIcon,
    NsAlertComponent,
    NsButtonComponent,
    NsFormFieldComponent,
    NsPanelMarcaComponent,
    NsQuantityInputComponent,
  ],
  template: `
    <ns-panel-marca
      icono="pencil"
      overline="Objetivos diarios"
      subtitulo="No se recalcularán al cambiar tu perfil hasta que vuelvas al cálculo automático."
      [cierreDeshabilitado]="enviando()"
    >
      <form class="ns-manuales" [id]="idFormulario" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
        @if (error(); as error) {
          <ns-alert type="error">{{ error }}</ns-alert>
        }
        <div class="ns-manuales__rejilla">
          <ns-form-field
            class="ns-manuales__campo"
            data-color="kcal"
            label="Energía"
            hint="Entre 1.000 y 6.000 kcal."
            obligatorio
          >
            <ns-quantity-input formControlName="kcal" [min]="1000" [max]="6000" [step]="50" unit="kcal" />
          </ns-form-field>
          <ns-form-field
            class="ns-manuales__campo"
            data-color="protein"
            label="Proteína"
            hint="Entre 30 y 400 g."
            obligatorio
          >
            <ns-quantity-input formControlName="proteinaG" [min]="30" [max]="400" [step]="5" unit="g" />
          </ns-form-field>
          <ns-form-field
            class="ns-manuales__campo"
            data-color="carbs"
            label="Hidratos de carbono"
            hint="Entre 0 y 900 g."
            obligatorio
          >
            <ns-quantity-input formControlName="carbohidratosG" [min]="0" [max]="900" [step]="5" unit="g" />
          </ns-form-field>
          <ns-form-field class="ns-manuales__campo" data-color="fat" label="Grasa" hint="Entre 20 y 300 g." obligatorio>
            <ns-quantity-input formControlName="grasaG" [min]="20" [max]="300" [step]="5" unit="g" />
          </ns-form-field>
        </div>
        <p class="ns-manuales__suma" [class.ns-manuales__suma--aviso]="descuadre()" aria-live="polite">
          <svg
            [lucideIcon]="descuadre() ? 'triangle-exclamation-point' : 'circle-check'"
            [size]="16"
            aria-hidden="true"
          ></svg>
          <span>{{ textoSuma() }}</span>
        </p>
      </form>
      <button nsPanelPie nsButton type="button" variant="secondary" [disabled]="enviando()" (click)="ref.close()">
        Cancelar
      </button>
      <button nsPanelPie nsButton type="submit" icon="check" [attr.form]="idFormulario" [loading]="enviando()">
        Guardar objetivos
      </button>
    </ns-panel-marca>
  `,
  styles: `
    .ns-manuales {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-4);
    }
    .ns-manuales__rejilla {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--ns-space-3);
      @media (max-width: 479.98px) {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    // Cada cifra en su tarjeta, con la franja del color de su dato.
    .ns-manuales__campo {
      --ns-manuales-color: var(--ns-data-kcal);
      padding: var(--ns-space-3);
      border: 1px solid var(--ns-border-tinted);
      border-top: 2px solid var(--ns-manuales-color);
      border-radius: var(--ns-radius-lg);
      background: rgba(9, 34, 23, 0.55);
    }
    .ns-manuales__campo[data-color='protein'] {
      --ns-manuales-color: var(--ns-data-protein);
    }
    .ns-manuales__campo[data-color='carbs'] {
      --ns-manuales-color: var(--ns-data-carbs);
    }
    .ns-manuales__campo[data-color='fat'] {
      --ns-manuales-color: var(--ns-data-fat);
    }
    .ns-manuales__suma {
      display: flex;
      align-items: center;
      gap: var(--ns-space-2);
      margin: 0;
      padding: var(--ns-space-3);
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-lg);
      background: var(--ns-brand-bg);
      color: var(--ns-text-secondary);
      font: 500 0.8125rem/1.25rem var(--ns-font-body);
      svg {
        flex-shrink: 0;
        color: var(--ns-brand);
      }
    }
    .ns-manuales__suma--aviso {
      border-color: var(--ns-warning-border);
      background: var(--ns-warning-bg);
      color: var(--ns-warning);
      svg {
        color: var(--ns-warning);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObjetivosManualesDialogComponent {
  protected readonly ref = inject<DialogRef<ObjetivosResponse>>(DialogRef);
  private readonly actuales = inject<ObjetivosResponse | null>(DIALOG_DATA, { optional: true });
  private readonly perfil = inject(PerfilService);

  protected readonly idFormulario = 'ns-objetivos-manuales';

  protected readonly form = new FormGroup({
    kcal: new FormControl<number | null>(this.actuales?.kcal ?? null, [
      Validators.required,
      Validators.min(1000),
      Validators.max(6000),
    ]),
    proteinaG: new FormControl<number | null>(this.actuales?.proteinaG ?? null, [
      Validators.required,
      Validators.min(30),
      Validators.max(400),
    ]),
    carbohidratosG: new FormControl<number | null>(this.actuales?.carbohidratosG ?? null, [
      Validators.required,
      Validators.min(0),
      Validators.max(900),
    ]),
    grasaG: new FormControl<number | null>(this.actuales?.grasaG ?? null, [
      Validators.required,
      Validators.min(20),
      Validators.max(300),
    ]),
  });

  private readonly valor = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  private readonly kcalMacros = computed(() => {
    const v = this.valor();
    return (
      (v.proteinaG ?? 0) * KCAL_G.proteina + (v.carbohidratosG ?? 0) * KCAL_G.hidratos + (v.grasaG ?? 0) * KCAL_G.grasa
    );
  });
  /** Los macros se alejan más de un 10 % de las kcal: el servidor avisará (no bloquea). */
  protected readonly descuadre = computed(() => {
    const kcal = this.valor().kcal ?? 0;
    return kcal > 0 && Math.abs(this.kcalMacros() - kcal) / kcal > 0.1;
  });
  protected readonly textoSuma = computed(() => {
    const texto = `Los macros suman ${formatearNumero(this.kcalMacros())} kcal.`;
    return this.descuadre() ? `${texto} Se alejan más de un 10 % de la energía que has fijado.` : texto;
  });

  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async guardar(): Promise<void> {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.enviando.set(true);
    this.error.set(null);
    try {
      const respuesta = await firstValueFrom(
        this.perfil.fijarObjetivosManuales({
          kcal: Number(v.kcal),
          proteinaG: Number(v.proteinaG),
          carbohidratosG: Number(v.carbohidratosG),
          grasaG: Number(v.grasaG),
        }),
      );
      this.ref.close(respuesta);
    } catch (e) {
      const error = aApiError(e);
      if (error.status === 400 && aplicarErroresServidor(this.form, error)) return;
      this.error.set(error.detalle);
    } finally {
      this.enviando.set(false);
    }
  }
}
