import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { LucideDynamicIcon } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';

import type { Alergeno, AlimentoResponse } from '@core/models';
import { ETIQUETAS_ALERGENO } from '@core/models/etiquetas';
import { ICONOS_ALERGENO } from '@features/alimentos/iconos-alergeno';
import { AdminCatalogoService } from '@core/services/admin/admin-catalogo.service';
import { aApiError } from '@core/util/api-error';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsCheckboxComponent } from '@shared/ui/form/checkbox.component';
import { NsChipGroupComponent } from '@shared/ui/form/chip-group.component';
import type { NsOpcion } from '@shared/ui/form/control-valor';
import { DialogShellComponent } from '@shared/ui/overlay/dialog-shell.component';
import { BloqueAlimentoComponent } from './componentes/bloque-alimento.component';
import { IdentidadAlimentoComponent } from './componentes/identidad-alimento.component';

export interface RevisionAlergenosData {
  alimento: AlimentoResponse;
}

/** Los 14 alérgenos de declaración obligatoria (Reglamento UE 1169/2011), en el orden de ETIQUETAS_ALERGENO. */
const ALERGENOS = Object.keys(ETIQUETAS_ALERGENO) as Alergeno[];

/**
 * Revisión de alérgenos de un alimento (docs/api/admin.md §6): contiene, trazas (chips de los 14
 * alérgenos) y lactosa → PUT /admin/alimentos/{id}/alergenos. Al guardar queda revisado y deja de
 * excluirse para los usuarios con alergias estrictas. Se cierra con el alimento actualizado; sin
 * valor si se cancela.
 *
 *   this.dialogos.open<RevisionAlergenosDialogComponent, AlimentoResponse, RevisionAlergenosData>(
 *     RevisionAlergenosDialogComponent, { titulo: 'Revisar alérgenos', size: 'lg', data: { alimento } });
 *
 * Misma cabecera de identidad y mismos bloques que la ficha y el formulario de edición; los 14
 * alérgenos en una rejilla simétrica (abstracts/_rejilla-alergenos.scss). Sin revisar, avisa de que
 * no tener nada marcado no confirma que no tenga alérgenos.
 * Un alérgeno marcado en "Contiene" no se ofrece como traza (sería redundante).
 */
@Component({
  selector: 'app-revision-alergenos-dialog',
  imports: [
    BloqueAlimentoComponent,
    DialogShellComponent,
    IdentidadAlimentoComponent,
    ReactiveFormsModule,
    NsAlertComponent,
    NsButtonComponent,
    NsCheckboxComponent,
    NsChipGroupComponent,
    LucideDynamicIcon,
  ],
  template: `
    <ns-dialog-shell>
      <form id="ns-revision-alergenos" class="ns-revision" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
        <app-identidad-alimento [alimento]="alimento" />

        @if (!alimento.alergenosRevisados) {
          <p class="ns-revision__aviso">
            <svg lucideIcon="triangle-exclamation-point" [size]="16" aria-hidden="true"></svg>
            <span>
              <strong>Datos sin confirmar.</strong> Que no haya nada marcado no significa que no tenga alérgenos:
              compáralo con la etiqueta y marca solo lo que declare.
            </span>
          </p>
        }

        <app-bloque-alimento icono="circle-check" titulo="Contiene" ayuda="Ingredientes del alimento.">
          <span bloqueExtra class="ns-revision__contador ns-tnum" [class.ns-revision__contador--activo]="numContiene()">
            <strong>{{ numContiene() }}</strong> de {{ total }}
          </span>
          <div class="ns-revision__rejilla">
            <ns-chip-group
              formControlName="alergenosContiene"
              [opciones]="opcionesContiene"
              etiqueta="Alérgenos que contiene"
              multiple
            />
          </div>
        </app-bloque-alimento>

        <app-bloque-alimento
          icono="circle-dot"
          titulo="Puede contener trazas"
          ayuda="Contaminación cruzada declarada por el fabricante."
        >
          <span bloqueExtra class="ns-revision__contador ns-tnum" [class.ns-revision__contador--activo]="numTrazas()">
            <strong>{{ numTrazas() }}</strong> de {{ total }}
          </span>
          <div class="ns-revision__rejilla ns-revision__rejilla--trazas">
            <ns-chip-group
              formControlName="alergenosTrazas"
              [opciones]="opcionesTrazas()"
              etiqueta="Alérgenos que puede contener como trazas"
              multiple
            />
          </div>
        </app-bloque-alimento>

        <app-bloque-alimento
          icono="milk"
          titulo="Intolerancias"
          ayuda="La lactosa va aparte de «Lácteos»: hay lácteos sin lactosa y la intolerancia no es una alergia."
        >
          <ns-checkbox class="ns-revision__opcion" formControlName="contieneLactosa">
            <span class="ns-revision__opcion-icono" aria-hidden="true"><svg lucideIcon="milk" [size]="18"></svg></span>
            <span class="ns-revision__opcion-textos">
              <span class="ns-revision__opcion-titulo">Contiene lactosa</span>
              <span class="ns-revision__opcion-detalle">Lleva leche o derivados con lactosa</span>
            </span>
          </ns-checkbox>
        </app-bloque-alimento>

        @if (error(); as mensaje) {
          <ns-alert type="error" titulo="No se ha podido guardar la revisión">{{ mensaje }}</ns-alert>
        }
      </form>

      <button
        nsDialogAcciones
        nsButton
        type="button"
        variant="secondary"
        [disabled]="guardando()"
        (click)="ref.close()"
      >
        Cancelar
      </button>
      <button
        nsDialogAcciones
        nsButton
        type="submit"
        form="ns-revision-alergenos"
        icon="shield-check"
        [loading]="guardando()"
      >
        Marcar como revisado
      </button>
    </ns-dialog-shell>
  `,
  styleUrl: './revision-alergenos-dialog.component.scss',
  host: { class: 'ns-ventana-alimento' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RevisionAlergenosDialogComponent {
  protected readonly ref = inject<DialogRef<AlimentoResponse>>(DialogRef);
  private readonly catalogo = inject(AdminCatalogoService);
  protected readonly alimento = inject<RevisionAlergenosData>(DIALOG_DATA).alimento;
  protected readonly total = ALERGENOS.length;

  protected readonly form = new FormGroup({
    alergenosContiene: new FormControl<Alergeno[]>([...this.alimento.alergenosContiene], { nonNullable: true }),
    alergenosTrazas: new FormControl<Alergeno[]>(
      this.alimento.alergenosTrazas.filter((a) => !this.alimento.alergenosContiene.includes(a)),
      { nonNullable: true },
    ),
    contieneLactosa: new FormControl(this.alimento.contieneLactosa, { nonNullable: true }),
  });

  protected readonly opcionesContiene: NsOpcion<Alergeno>[] = ALERGENOS.map((valor) => ({
    valor,
    etiqueta: ETIQUETAS_ALERGENO[valor],
    icono: ICONOS_ALERGENO[valor],
  }));
  private readonly contiene = toSignal(this.form.controls.alergenosContiene.valueChanges, {
    initialValue: this.form.controls.alergenosContiene.value,
  });
  private readonly trazas = toSignal(this.form.controls.alergenosTrazas.valueChanges, {
    initialValue: this.form.controls.alergenosTrazas.value,
  });
  protected readonly numContiene = computed(() => this.contiene().length);
  protected readonly numTrazas = computed(() => this.trazas().length);
  protected readonly opcionesTrazas = computed<NsOpcion<Alergeno>[]>(() => {
    const contiene = this.contiene();
    return ALERGENOS.map((valor) => ({
      valor,
      etiqueta: ETIQUETAS_ALERGENO[valor],
      icono: ICONOS_ALERGENO[valor],
      deshabilitada: contiene.includes(valor),
    }));
  });

  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    // Lo que pasa a "Contiene" sale de las trazas.
    this.form.controls.alergenosContiene.valueChanges.subscribe((contiene) => {
      const trazas = this.form.controls.alergenosTrazas.value;
      const filtradas = trazas.filter((a) => !contiene.includes(a));
      if (filtradas.length !== trazas.length) this.form.controls.alergenosTrazas.setValue(filtradas);
    });
  }

  protected async guardar(): Promise<void> {
    if (this.guardando()) return;
    this.guardando.set(true);
    this.error.set(null);
    try {
      const alimento = await firstValueFrom(this.catalogo.revisarAlergenos(this.alimento.id, this.form.getRawValue()));
      this.ref.close(alimento);
    } catch (e) {
      this.error.set(aApiError(e).detalle);
    } finally {
      this.guardando.set(false);
    }
  }
}
