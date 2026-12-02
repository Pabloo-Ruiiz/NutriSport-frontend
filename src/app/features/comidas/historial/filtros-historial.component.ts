import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon } from '@lucide/angular';

import type { OrigenComida, TipoComida } from '@core/models';
import {
  ETIQUETAS_ORIGEN_COMIDA,
  ETIQUETAS_TIPO_COMIDA,
  ICONOS_TIPO_COMIDA,
  ORDEN_TIPOS_COMIDA,
} from '@core/models/etiquetas';
import { MAX_DIAS_HISTORIAL } from '@core/services/comidas.service';
import { diasEntre, hoyLocal, sumarDias } from '@core/util/fechas';
import { formatearFecha } from '@shared/pipes/formato';
import { idUnico } from '@shared/ui/form/control-campo';
import { NsInputDirective } from '@shared/ui/form/input.directive';
import type { FiltrosHistorial } from './historial-comidas.store';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export const ICONOS_ORIGEN: Record<OrigenComida, string> = {
  MANUAL: 'pencil',
  FOTO: 'camera',
  PLAN: 'calendar',
  RECETA: 'library',
  COPIA: 'copy',
  CODIGO_BARRAS: 'scan-barcode',
};

/** Atajos de fechas: los últimos N días hasta hoy. */
export const ATAJOS_DIAS = [7, 30, 90] as const;

/** Fallo del rango de fechas, o null si es válido. */
export function errorRango(desde: string, hasta: string, maximo: string): string | null {
  if (!FECHA.test(desde) || !FECHA.test(hasta)) return 'Indica las dos fechas.';
  if (desde > hasta) return 'La fecha de inicio debe ser anterior a la de fin.';
  if (hasta > maximo) return 'La fecha de fin puede ser como mucho mañana.';
  if (diasEntre(desde, hasta) + 1 > MAX_DIAS_HISTORIAL) return `Elige como mucho ${MAX_DIAS_HISTORIAL} días.`;
  return null;
}

interface Opcion<T> {
  valor: T;
  etiqueta: string;
  icono: string;
}

/**
 * Contenido del panel «Filtros» del historial (DESIGN.md §7.9 y «Comidas»), en cuatro apartados:
 * periodo rápido (últimos 7, 30 o 90 días), fechas a medida (como mucho 92 días; el rango no válido
 * se marca en rojo con su motivo), tipo de comida (una o todas) y origen (varios a la vez). Las
 * opciones son casillas uniformes con icono; la elegida, con fondo y borde verdes y un check.
 *
 * Emite `cambio` con los filtros completos cada vez que cambian y son válidos, o null mientras el
 * rango de fechas no lo es.
 */
@Component({
  selector: 'app-filtros-historial',
  imports: [FormsModule, LucideDynamicIcon, NgTemplateOutlet, NsInputDirective],
  template: `
    <div class="ns-fh">
      <!-- Periodo rápido -->
      <section class="ns-fh__seccion ns-fh__seccion--periodo" [attr.aria-labelledby]="ids.periodo">
        <header class="ns-fh__cabecera">
          <span class="ns-fh__icono" aria-hidden="true"><svg lucideIcon="zap" [size]="16"></svg></span>
          <h3 class="ns-fh__titulo" [id]="ids.periodo">Periodo rápido</h3>
          <span class="ns-fh__estado" [class.ns-fh__estado--activo]="atajoActivo() !== 30">
            {{ atajoActivo() ? 'Últimos ' + atajoActivo() + ' días' : 'A medida' }}
          </span>
        </header>
        <div class="ns-fh__segmentos" role="group" [attr.aria-labelledby]="ids.periodo">
          @for (dias of atajos; track dias) {
            <button
              type="button"
              class="ns-fh__segmento"
              [attr.aria-pressed]="atajoActivo() === dias"
              (click)="elegirAtajo(dias)"
            >
              <span class="ns-fh__segmento-cifra ns-tnum">{{ dias }}</span>
              <span class="ns-fh__segmento-texto">días</span>
            </button>
          }
        </div>
      </section>

      <!-- Fechas a medida -->
      <section
        class="ns-fh__seccion ns-fh__seccion--fechas"
        [class.ns-fh__seccion--error]="!!error()"
        [attr.aria-labelledby]="ids.fechas"
      >
        <header class="ns-fh__cabecera">
          <span class="ns-fh__icono" aria-hidden="true"><svg lucideIcon="calendar" [size]="16"></svg></span>
          <h3 class="ns-fh__titulo" [id]="ids.fechas">Fechas</h3>
          <span class="ns-fh__estado ns-tnum" [class.ns-fh__estado--error]="!!error()">{{ diasRango() }}</span>
        </header>
        <div class="ns-fh__fechas">
          <label class="ns-fh__fecha">
            <span class="ns-fh__fecha-etiqueta">Desde</span>
            <input
              nsInput
              type="date"
              [max]="hasta()"
              [ngModel]="desde()"
              (ngModelChange)="cambiarFechas($event, hasta())"
              [invalido]="!!error()"
              [descritoPor]="idError"
            />
          </label>
          <span class="ns-fh__flecha" aria-hidden="true"><svg lucideIcon="chevron-right" [size]="18"></svg></span>
          <label class="ns-fh__fecha">
            <span class="ns-fh__fecha-etiqueta">Hasta</span>
            <input
              nsInput
              type="date"
              [min]="desde()"
              [max]="maximo"
              [ngModel]="hasta()"
              (ngModelChange)="cambiarFechas(desde(), $event)"
              [invalido]="!!error()"
              [descritoPor]="idError"
            />
          </label>
        </div>
        <p class="ns-fh__error" [id]="idError" [hidden]="!error()" role="alert">
          <svg lucideIcon="triangle-exclamation-point" [size]="16" aria-hidden="true"></svg>
          {{ error() }}
        </p>
        @if (!error()) {
          <p class="ns-fh__ayuda">{{ resumenFechas() }} · como mucho {{ maxDias }} días</p>
        }
      </section>

      <!-- Tipo de comida -->
      <section class="ns-fh__seccion ns-fh__seccion--tipo" [attr.aria-labelledby]="ids.tipo">
        <header class="ns-fh__cabecera">
          <span class="ns-fh__icono" aria-hidden="true"><svg lucideIcon="utensils" [size]="16"></svg></span>
          <h3 class="ns-fh__titulo" [id]="ids.tipo">Tipo de comida</h3>
          <span class="ns-fh__estado" [class.ns-fh__estado--activo]="!!valor().tipo">
            {{ valor().tipo ? etiquetaTipo(valor().tipo!) : 'Todos' }}
          </span>
        </header>
        <div class="ns-fh__opciones" role="group" [attr.aria-labelledby]="ids.tipo">
          <ng-container
            [ngTemplateOutlet]="casilla"
            [ngTemplateOutletContext]="{ $implicit: todos, marcada: !valor().tipo, grupo: 'tipo' }"
          />
          @for (o of tipos; track o.valor) {
            <ng-container
              [ngTemplateOutlet]="casilla"
              [ngTemplateOutletContext]="{ $implicit: o, marcada: valor().tipo === o.valor, grupo: 'tipo' }"
            />
          }
        </div>
      </section>

      <!-- Origen -->
      <section class="ns-fh__seccion ns-fh__seccion--origen" [attr.aria-labelledby]="ids.origen">
        <header class="ns-fh__cabecera">
          <span class="ns-fh__icono" aria-hidden="true"><svg lucideIcon="circle-dot" [size]="16"></svg></span>
          <h3 class="ns-fh__titulo" [id]="ids.origen">Origen</h3>
          <span class="ns-fh__estado" [class.ns-fh__estado--activo]="valor().origenes.length > 0">
            {{
              valor().origenes.length === 0
                ? 'Todos'
                : valor().origenes.length === 1
                  ? '1 seleccionado'
                  : valor().origenes.length + ' seleccionados'
            }}
          </span>
        </header>
        <div class="ns-fh__opciones ns-fh__opciones--origen" role="group" [attr.aria-labelledby]="ids.origen">
          @for (o of origenes; track o.valor) {
            <ng-container
              [ngTemplateOutlet]="casilla"
              [ngTemplateOutletContext]="{
                $implicit: o,
                marcada: valor().origenes.includes(o.valor),
                grupo: 'origen',
              }"
            />
          }
        </div>
      </section>
    </div>

    <!-- Casilla seleccionable: icono uniforme, etiqueta y check cuando está marcada. -->
    <ng-template #casilla let-o let-marcada="marcada" let-grupo="grupo">
      <button type="button" class="ns-fh__opcion" [attr.aria-pressed]="marcada" (click)="pulsar(grupo, o.valor)">
        <span class="ns-fh__opcion-icono" aria-hidden="true"><svg [lucideIcon]="o.icono" [size]="18"></svg></span>
        <span class="ns-fh__opcion-texto">{{ o.etiqueta }}</span>
        @if (marcada) {
          <span class="ns-fh__check" aria-hidden="true"><svg lucideIcon="check" [size]="12"></svg></span>
        }
      </button>
    </ng-template>
  `,
  styleUrl: './filtros-historial.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FiltrosHistorialComponent {
  readonly valor = input.required<FiltrosHistorial>();
  readonly cambio = output<FiltrosHistorial | null>();

  protected readonly hoy = hoyLocal();
  protected readonly maximo = sumarDias(this.hoy, 1);
  protected readonly maxDias = MAX_DIAS_HISTORIAL;
  protected readonly idError = idUnico('ns-filtros-error');
  protected readonly ids = {
    periodo: idUnico('ns-filtros-periodo'),
    fechas: idUnico('ns-filtros-fechas'),
    tipo: idUnico('ns-filtros-tipo'),
    origen: idUnico('ns-filtros-origen'),
  };

  /** Fechas en edición: pueden no ser válidas todavía. */
  protected readonly desde = linkedSignal(() => this.valor().desde);
  protected readonly hasta = linkedSignal(() => this.valor().hasta);
  /** Se limpia cuando llegan filtros nuevos (p. ej. al restablecer). */
  protected readonly error = linkedSignal<FiltrosHistorial, string | null>({
    source: this.valor,
    computation: () => null,
  });

  protected readonly atajos = ATAJOS_DIAS;
  /** El atajo que coincide con las fechas (hasta hoy), o null si son a medida. */
  protected readonly atajoActivo = computed(() => {
    if (this.hasta() !== this.hoy || !FECHA.test(this.desde())) return null;
    const dias = diasEntre(this.desde(), this.hasta()) + 1;
    return ATAJOS_DIAS.find((d) => d === dias) ?? null;
  });
  /** "30 días" del rango en edición ("Rango no válido" si no lo es). */
  protected readonly diasRango = computed(() => {
    if (this.error()) return 'Rango no válido';
    if (!FECHA.test(this.desde()) || !FECHA.test(this.hasta())) return '—';
    const dias = diasEntre(this.desde(), this.hasta()) + 1;
    return dias === 1 ? '1 día' : `${dias} días`;
  });
  /** "Del 30 oct al 28 nov". */
  protected readonly resumenFechas = computed(() =>
    FECHA.test(this.desde()) && FECHA.test(this.hasta())
      ? `Del ${formatearFecha(this.desde(), 'diaMes')} al ${formatearFecha(this.hasta(), 'diaMes')}`
      : 'Elige las dos fechas',
  );

  protected readonly todos: Opcion<null> = { valor: null, etiqueta: 'Todos', icono: 'utensils' };
  protected readonly tipos: Opcion<TipoComida>[] = ORDEN_TIPOS_COMIDA.map((valor) => ({
    valor,
    etiqueta: ETIQUETAS_TIPO_COMIDA[valor],
    icono: ICONOS_TIPO_COMIDA[valor],
  }));
  protected readonly origenes: Opcion<OrigenComida>[] = (Object.keys(ETIQUETAS_ORIGEN_COMIDA) as OrigenComida[]).map(
    (valor) => ({ valor, etiqueta: ETIQUETAS_ORIGEN_COMIDA[valor], icono: ICONOS_ORIGEN[valor] }),
  );

  protected etiquetaTipo(tipo: TipoComida): string {
    return ETIQUETAS_TIPO_COMIDA[tipo];
  }

  /**
   * Casilla pulsada. Tipo: "Todos" (null) o uno; pulsar el marcado vuelve a "Todos". Origen: se
   * añade o se quita (vacío = todos).
   */
  protected pulsar(grupo: 'tipo' | 'origen', valor: TipoComida | OrigenComida | null): void {
    if (grupo === 'tipo') {
      const tipo = valor as TipoComida | null;
      this.emitir({ tipo: tipo === this.valor().tipo ? null : tipo });
      return;
    }
    const origen = valor as OrigenComida;
    const actuales = this.valor().origenes;
    this.emitir({
      origenes: actuales.includes(origen) ? actuales.filter((o) => o !== origen) : [...actuales, origen],
    });
  }

  /** Atajo elegido: los últimos N días hasta hoy. */
  protected elegirAtajo(dias: number): void {
    this.cambiarFechas(sumarDias(this.hoy, -(dias - 1)), this.hoy);
  }

  protected cambiarFechas(desde: string, hasta: string): void {
    this.desde.set(desde);
    this.hasta.set(hasta);
    const error = errorRango(desde, hasta, this.maximo);
    this.error.set(error);
    if (error) this.cambio.emit(null);
    else this.emitir({ desde, hasta });
  }

  protected emitir(cambios: Partial<FiltrosHistorial>): void {
    if (this.error()) {
      this.cambio.emit(null);
      return;
    }
    this.cambio.emit({ ...this.valor(), desde: this.desde(), hasta: this.hasta(), ...cambios });
  }
}
