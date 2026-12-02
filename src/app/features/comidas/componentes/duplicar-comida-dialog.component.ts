import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon } from '@lucide/angular';

import type { RegistroComidaResponse, TipoComida } from '@core/models';
import { ETIQUETAS_TIPO_COMIDA, ICONOS_TIPO_COMIDA, ORDEN_TIPOS_COMIDA } from '@core/models/etiquetas';
import { ComidasService } from '@core/services/comidas.service';
import { aApiError } from '@core/util/api-error';
import { hoyLocal, sumarDias } from '@core/util/fechas';
import { formatearFecha, formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsFormFieldComponent } from '@shared/ui/form/form-field.component';
import { NsInputDirective } from '@shared/ui/form/input.directive';
import { NsPanelMarcaComponent } from '@shared/ui/overlay/panel-marca.component';
import { etiquetaTipo, horaCorta, iconoTipo, resumirAlimentos } from './comida-util';

export interface DuplicarComidaData {
  comida: RegistroComidaResponse;
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

interface OpcionDia {
  fecha: string;
  etiqueta: string;
  detalle: string;
}

interface OpcionTipo {
  valor: TipoComida | null;
  etiqueta: string;
  detalle: string | null;
  icono: string;
}

/**
 * Duplicar una comida en otra fecha (DESIGN.md «Comidas» › «Duplicar comida»): fecha (hoy por
 * defecto, como mucho mañana; atajos Ayer · Hoy · Mañana o cualquier otra) y, opcionalmente, otro
 * tipo de comida → POST /comidas/{id}/duplicar. Se cierra con la comida nueva (origen COPIA); sin
 * valor si se cancela. Mientras se duplica no se puede cerrar.
 *
 *   this.dialogos.open<DuplicarComidaDialogComponent, RegistroComidaResponse, DuplicarComidaData>(
 *     DuplicarComidaDialogComponent, { titulo: 'Duplicar comida', size: 'md', data: { comida } });
 */
@Component({
  selector: 'app-duplicar-comida-dialog',
  imports: [
    FormsModule,
    LucideDynamicIcon,
    NsAlertComponent,
    NsButtonComponent,
    NsFormFieldComponent,
    NsInputDirective,
    NsPanelMarcaComponent,
  ],
  template: `
    <ns-panel-marca
      icono="copy"
      overline="Copiar en otro día"
      subtitulo="Se copian todos los alimentos con sus cantidades."
      etiquetaCerrar="Cancelar y cerrar"
      [cierreDeshabilitado]="guardando()"
    >
      <form id="ns-duplicar-form" class="ns-dup" (ngSubmit)="duplicar()" novalidate>
        <!-- Comida original -->
        <section class="ns-dup__original" aria-labelledby="ns-dup-original">
          <h3 class="ns-dup__etiqueta" id="ns-dup-original">Comida original</h3>
          <div class="ns-dup__original-tarjeta">
            <span class="ns-dup__original-icono" aria-hidden="true"><svg [lucideIcon]="icono" [size]="20"></svg></span>
            <div class="ns-dup__original-textos">
              <p class="ns-dup__original-titulo">
                <span class="ns-dup__tipo">{{ tipoOriginal }}</span>
                <span class="ns-dup__kcal ns-tnum">{{ n(comida.totales.kcal) }} kcal</span>
              </p>
              <p class="ns-dup__cuando">{{ cuandoOriginal }}</p>
              <p class="ns-dup__alimentos">{{ alimentos }}</p>
              <p class="ns-dup__macros ns-tnum">
                <span class="ns-dup__mini ns-dup__mini--p">P {{ n(comida.totales.proteina, 1) }} g</span>
                <span class="ns-dup__mini ns-dup__mini--hc">HC {{ n(comida.totales.carbohidratos, 1) }} g</span>
                <span class="ns-dup__mini ns-dup__mini--g">G {{ n(comida.totales.grasa, 1) }} g</span>
              </p>
            </div>
          </div>
        </section>

        <p class="ns-dup__flecha" aria-hidden="true"><svg lucideIcon="arrow-down" [size]="16"></svg> Se copiará en</p>

        <!-- Fecha -->
        <fieldset class="ns-dup__grupo" [class.ns-dup__grupo--error]="!!errorFecha()">
          <legend class="ns-dup__etiqueta">Día <span class="ns-dup__obligatorio" aria-hidden="true">*</span></legend>
          <div class="ns-dup__dias">
            @for (d of dias; track d.fecha) {
              <label class="ns-dup__opcion ns-dup__opcion--dia">
                <input
                  type="radio"
                  name="dia"
                  class="ns-dup__nativo"
                  [value]="d.fecha"
                  [checked]="fecha() === d.fecha"
                  (change)="cambiarFecha(d.fecha)"
                />
                <span class="ns-dup__opcion-titulo">{{ d.etiqueta }}</span>
                <span class="ns-dup__opcion-detalle">{{ d.detalle }}</span>
                <svg class="ns-dup__check" lucideIcon="circle-check" [size]="16" aria-hidden="true"></svg>
              </label>
            }
          </div>
          <ns-form-field label="O elige otra fecha">
            <input
              nsInput
              type="date"
              name="fecha"
              [max]="fechaMaxima"
              [ngModel]="fecha()"
              (ngModelChange)="cambiarFecha($event)"
              [invalido]="!!errorFecha()"
              descritoPor="ns-duplicar-error-fecha"
            />
          </ns-form-field>
          <p class="ns-dup__error" id="ns-duplicar-error-fecha" role="alert" [hidden]="!errorFecha()">
            <svg lucideIcon="circle-exclamation-point" [size]="14" aria-hidden="true"></svg>{{ errorFecha() }}
          </p>
        </fieldset>

        <!-- Tipo de comida -->
        <fieldset class="ns-dup__grupo">
          <legend class="ns-dup__etiqueta">Tipo de comida</legend>
          <div class="ns-dup__tipos">
            @for (t of tipos; track t.valor) {
              <label class="ns-dup__opcion ns-dup__opcion--tipo" [class.ns-dup__opcion--mantener]="t.valor === null">
                <input
                  type="radio"
                  name="tipoComida"
                  class="ns-dup__nativo"
                  [checked]="tipoComida() === t.valor"
                  (change)="tipoComida.set(t.valor)"
                />
                <span class="ns-dup__tipo-icono" aria-hidden="true"
                  ><svg [lucideIcon]="t.icono" [size]="16"></svg
                ></span>
                <span class="ns-dup__tipo-textos">
                  <span class="ns-dup__opcion-titulo">{{ t.etiqueta }}</span>
                  @if (t.detalle) {
                    <span class="ns-dup__opcion-detalle">{{ t.detalle }}</span>
                  }
                </span>
                <svg class="ns-dup__check" lucideIcon="circle-check" [size]="16" aria-hidden="true"></svg>
              </label>
            }
          </div>
        </fieldset>

        @if (error(); as error) {
          <ns-alert type="error">{{ error }}</ns-alert>
        }
      </form>

      <p nsPanelEstado class="ns-dup__resumen" [class.ns-dup__resumen--error]="!!errorFecha()" aria-live="polite">
        @if (guardando()) {
          Duplicando la comida…
        } @else if (errorFecha()) {
          <svg lucideIcon="triangle-exclamation-point" [size]="16" aria-hidden="true"></svg>
          Revisa la fecha
        } @else {
          <svg lucideIcon="calendar-days" [size]="16" aria-hidden="true"></svg>
          <span class="ns-dup__resumen-texto">{{ destino() }}</span>
        }
      </p>
      <button nsPanelPie nsButton type="button" variant="secondary" [disabled]="guardando()" (click)="ref.close()">
        Cancelar
      </button>
      <button nsPanelPie nsButton type="submit" form="ns-duplicar-form" icon="copy" [loading]="guardando()">
        {{ guardando() ? 'Duplicando…' : 'Duplicar comida' }}
      </button>
    </ns-panel-marca>
  `,
  styleUrl: './duplicar-comida-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DuplicarComidaDialogComponent {
  protected readonly ref = inject<DialogRef<RegistroComidaResponse>>(DialogRef);
  private readonly comidasService = inject(ComidasService);
  protected readonly comida = inject<DuplicarComidaData>(DIALOG_DATA).comida;

  protected readonly n = formatearNumero;
  protected readonly fechaMaxima = sumarDias(hoyLocal(), 1);
  protected readonly tipoOriginal = etiquetaTipo(this.comida);
  protected readonly icono = iconoTipo(this.comida);
  protected readonly alimentos = resumirAlimentos(this.comida.alimentos.map((a) => a.nombre));
  /** "Martes, 24 de noviembre · 08:30". */
  protected readonly cuandoOriginal = [formatearFecha(this.comida.fecha, 'larga'), horaCorta(this.comida)]
    .filter(Boolean)
    .join(' · ');

  /** Atajos: ayer, hoy y mañana (el máximo que admite la API). */
  protected readonly dias: OpcionDia[] = [
    {
      fecha: sumarDias(hoyLocal(), -1),
      etiqueta: 'Ayer',
      detalle: formatearFecha(sumarDias(hoyLocal(), -1), 'diaMes'),
    },
    { fecha: hoyLocal(), etiqueta: 'Hoy', detalle: formatearFecha(hoyLocal(), 'diaMes') },
    { fecha: this.fechaMaxima, etiqueta: 'Mañana', detalle: formatearFecha(this.fechaMaxima, 'diaMes') },
  ];

  /** null: se mantiene el tipo de la original. */
  protected readonly tipos: OpcionTipo[] = [
    { valor: null, etiqueta: 'Mantener', detalle: this.tipoOriginal, icono: 'copy' },
    ...ORDEN_TIPOS_COMIDA.map((valor) => ({
      valor,
      etiqueta: ETIQUETAS_TIPO_COMIDA[valor],
      detalle: null,
      icono: ICONOS_TIPO_COMIDA[valor],
    })),
  ];

  protected readonly fecha = signal(hoyLocal());
  protected readonly tipoComida = signal<TipoComida | null>(null);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorFecha = signal<string | null>(null);

  /** Resumen del pie: "Martes, 1 de diciembre · Cena". */
  protected readonly destino = computed(() => {
    const fecha = this.fecha();
    const dia = FECHA.test(fecha) ? formatearFecha(fecha, 'larga') : 'Sin fecha';
    const tipo = this.tipoComida();
    const texto = `${dia} · ${tipo ? ETIQUETAS_TIPO_COMIDA[tipo] : this.tipoOriginal}`;
    return texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1);
  });

  protected cambiarFecha(fecha: string): void {
    this.fecha.set(fecha);
    this.errorFecha.set(null);
  }

  protected duplicar(): void {
    if (this.guardando()) return;
    const fecha = this.fecha();
    if (!FECHA.test(fecha)) {
      this.errorFecha.set('Indica la fecha.');
      return;
    }
    if (fecha > this.fechaMaxima) {
      this.errorFecha.set('La fecha puede ser como mucho mañana.');
      return;
    }

    this.guardando.set(true);
    this.error.set(null);
    this.ref.disableClose = true;
    this.comidasService.duplicar(this.comida.id, { fecha, tipoComida: this.tipoComida() ?? undefined }).subscribe({
      next: (nueva) => {
        this.ref.disableClose = false;
        this.ref.close(nueva);
      },
      error: (e: unknown) => {
        const error = aApiError(e);
        const deFecha = error.errores.find((c) => c.campo === 'fecha');
        if (deFecha) this.errorFecha.set(deFecha.mensaje);
        else this.error.set(error.detalle);
        this.guardando.set(false);
        this.ref.disableClose = false;
      },
    });
  }
}
