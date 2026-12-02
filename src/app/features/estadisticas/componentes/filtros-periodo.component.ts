import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon } from '@lucide/angular';

import type { Agrupacion } from '@core/models';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsFormFieldComponent } from '@shared/ui/form/form-field.component';
import { NsInputDirective } from '@shared/ui/form/input.directive';
import { NsSegmentedComponent } from '@shared/ui/form/segmented.component';
import { NsSwitchComponent } from '@shared/ui/form/switch.component';
import {
  AGRUPACIONES,
  type FiltrosEstadisticas,
  PERIODOS,
  type Periodo,
  type PeriodoRapido,
  agrupacionPorDefecto,
  errorRango,
  rangoDePeriodo,
} from '../estadisticas';

/**
 * Filtros de las estadísticas (DESIGN.md §7.14): periodo (7 días · 4 semanas · 3 meses ·
 * Personalizado), agrupación (Día / Semana / Mes) y "Comparar con el periodo anterior".
 *
 * No guarda estado propio: recibe los filtros de la URL y emite los nuevos en `cambiar` (la página
 * los lleva a los queryParams). Solo el rango personalizado se edita aquí hasta pulsar "Aplicar",
 * con el error de validación (≤ 366 días, no futuro, fin ≥ inicio) junto a las fechas.
 */
@Component({
  selector: 'app-filtros-periodo',
  imports: [
    FormsModule,
    LucideDynamicIcon,
    NsButtonComponent,
    NsFormFieldComponent,
    NsInputDirective,
    NsSegmentedComponent,
    NsSwitchComponent,
  ],
  template: `
    <div class="ns-filtros__fila">
      <div class="ns-filtros__grupo ns-filtros__grupo--periodo">
        <span class="ns-filtros__etiqueta" aria-hidden="true">
          <svg lucideIcon="calendar-days" [size]="14"></svg>Periodo
        </span>
        <ns-segmented
          etiqueta="Periodo"
          [opciones]="periodos"
          [ngModel]="periodoMostrado()"
          (ngModelChange)="elegirPeriodo($event)"
        />
      </div>
      <div class="ns-filtros__grupo">
        <span class="ns-filtros__etiqueta" aria-hidden="true">
          <svg lucideIcon="chart-column" [size]="14"></svg>Agrupar por
        </span>
        <ns-segmented
          etiqueta="Agrupar por"
          [opciones]="agrupaciones"
          [ngModel]="filtros().agrupacion"
          (ngModelChange)="elegirAgrupacion($event)"
        />
      </div>
      <div class="ns-filtros__grupo">
        <span class="ns-filtros__etiqueta" aria-hidden="true">
          <svg lucideIcon="calendar-sync" [size]="14"></svg>Comparar
        </span>
        <div class="ns-filtros__comparar" [class.ns-filtros__comparar--activo]="filtros().comparar">
          <ns-switch [ngModel]="filtros().comparar" (ngModelChange)="emitir({ comparar: $event })">
            <span class="ns-sr-only">Comparar con el </span>Periodo anterior
          </ns-switch>
        </div>
      </div>
    </div>

    @if (periodoMostrado() === 'personalizado') {
      <form class="ns-filtros__rango" (ngSubmit)="aplicarRango()" aria-label="Periodo personalizado">
        <ns-form-field label="Desde">
          <input
            nsInput
            type="date"
            name="desde"
            [max]="hoy()"
            [ngModel]="desde()"
            (ngModelChange)="desde.set($event)"
          />
        </ns-form-field>
        <ns-form-field label="Hasta">
          <input
            nsInput
            type="date"
            name="hasta"
            [max]="hoy()"
            [ngModel]="hasta()"
            (ngModelChange)="hasta.set($event)"
          />
        </ns-form-field>
        <button nsButton type="submit" icon="check">Aplicar</button>
        @if (errorMostrado()) {
          <p class="ns-filtros__error" role="alert">{{ errorMostrado() }}</p>
        }
      </form>
    }
  `,
  styles: `
    @use 'abstracts/breakpoints' as bp;

    :host {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-3);
    }
    .ns-filtros__fila {
      display: grid;
      // 4 : 3 : 3 → cada opción de Periodo (4) y de Agrupar (3) mide lo mismo, y Comparar iguala a Agrupar.
      grid-template-columns: minmax(0, 4fr) minmax(0, 3fr) minmax(0, 3fr);
      gap: var(--ns-space-4);
      align-items: end;
      @include bp.down(lg) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        .ns-filtros__grupo--periodo {
          grid-column: 1 / -1;
        }
      }
      @include bp.down(sm) {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .ns-filtros__grupo {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-2);
      min-width: 0;
    }
    .ns-filtros__etiqueta {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--ns-text-tertiary);
      font: 700 0.6875rem/1rem var(--ns-font-body);
      letter-spacing: 0.08em;
      text-transform: uppercase;
      svg {
        color: var(--ns-brand);
      }
    }
    // Segmentados en píldora a lo ancho, con la opción elegida en verde.
    ns-segmented {
      display: flex;
      width: 100%;
      ::ng-deep .ns-segmented__grupo {
        width: 100%;
        padding: 4px;
        border: 1px solid var(--ns-border-tinted);
        border-radius: var(--ns-radius-full);
        background: rgba(9, 34, 23, 0.72);
      }
      // Todas las opciones del mismo ancho, sea cual sea la longitud del texto.
      ::ng-deep .ns-segmented__opcion {
        flex: 1 1 0;
        min-width: 0;
        height: 38px;
        padding-inline: var(--ns-space-2);
        border-radius: var(--ns-radius-full);
        font-weight: 600;
        @include bp.down(md) {
          height: 44px;
        }
      }
      // Periodo en móvil: 2 × 2 (las cuatro opciones no caben en una fila sin cortarse).
      @include bp.down(sm) {
        .ns-filtros__grupo--periodo & ::ng-deep .ns-segmented__grupo {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          border-radius: var(--ns-radius-xl);
        }
      }
      ::ng-deep .ns-segmented__opcion--activa {
        border-color: var(--ns-brand);
        background: var(--ns-brand);
        color: var(--ns-brand-surface);
        box-shadow: 0 6px 16px -8px var(--ns-brand);
      }
    }
    // Comparar: tarjeta conmutador de la misma altura que los segmentados (4 + 38 + 4 + bordes).
    .ns-filtros__comparar {
      display: flex;
      align-items: center;
      box-sizing: border-box;
      height: 48px;
      padding: 0 var(--ns-space-4) 0 var(--ns-space-5);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-full);
      background: rgba(9, 34, 23, 0.72);
      transition:
        border-color var(--ns-duration-fast) var(--ns-ease-out),
        background-color var(--ns-duration-fast) var(--ns-ease-out);
      &:hover {
        border-color: var(--ns-brand-border);
      }
      @include bp.down(md) {
        height: 54px;
      }
    }
    .ns-filtros__comparar--activo {
      border-color: var(--ns-brand);
      background: var(--ns-brand-bg);
    }
    // Texto a la izquierda y conmutador a la derecha, en una sola línea.
    ns-switch {
      flex: 1;
      min-width: 0;
      flex-direction: row-reverse;
      justify-content: space-between;
      gap: var(--ns-space-3);
      ::ng-deep .ns-switch__texto {
        overflow: hidden;
        color: var(--ns-text-secondary);
        font: 600 0.8125rem/1.125rem var(--ns-font-body);
        white-space: nowrap;
        text-overflow: ellipsis;
      }
    }
    .ns-filtros__comparar--activo ns-switch ::ng-deep .ns-switch__texto {
      color: var(--ns-text);
    }
    .ns-filtros__rango {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ns-space-3);
      align-items: flex-end;
      padding: var(--ns-space-3);
      border: 1px dashed var(--ns-brand-border);
      border-radius: var(--ns-radius-lg);
      background: rgba(9, 34, 23, 0.5);
    }
    .ns-filtros__error {
      flex-basis: 100%;
      margin: 0;
      color: var(--ns-error);
      font: 500 0.875rem/1.25rem var(--ns-font-body);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FiltrosPeriodoComponent {
  readonly filtros = input.required<FiltrosEstadisticas>();
  readonly hoy = input.required<string>();
  readonly cambiar = output<FiltrosEstadisticas>();

  protected readonly periodos = PERIODOS.map((p) => ({ valor: p.valor, etiqueta: p.etiqueta }));
  protected readonly agrupaciones = AGRUPACIONES.map((a) => ({ valor: a.valor, etiqueta: a.etiqueta }));

  /** "Personalizado" se marca al elegirlo, antes de aplicar un rango. */
  private readonly editandoRango = linkedSignal({ source: this.filtros, computation: () => false });
  protected readonly periodoMostrado = computed<Periodo>(() =>
    this.editandoRango() ? 'personalizado' : this.filtros().periodo,
  );

  protected readonly desde = linkedSignal(() => this.filtros().desde);
  protected readonly hasta = linkedSignal(() => this.filtros().hasta);
  private readonly intentado = linkedSignal({ source: this.filtros, computation: () => false });
  protected readonly error = computed(() => errorRango(this.desde(), this.hasta(), this.hoy()));
  /** El error se enseña tras pulsar "Aplicar" (no mientras se escribe la primera fecha). */
  protected readonly errorMostrado = computed(() => (this.intentado() ? this.error() : null));

  protected elegirPeriodo(periodo: Periodo): void {
    if (periodo === 'personalizado') {
      this.editandoRango.set(true);
      return;
    }
    const rango = rangoDePeriodo(periodo as PeriodoRapido, this.hoy());
    this.emitir({ periodo, ...rango, agrupacion: agrupacionPorDefecto(rango.desde, rango.hasta) });
  }

  protected elegirAgrupacion(agrupacion: Agrupacion): void {
    this.emitir({ agrupacion });
  }

  protected aplicarRango(): void {
    this.intentado.set(true);
    if (this.error()) return;
    const desde = this.desde();
    const hasta = this.hasta();
    this.emitir({ periodo: 'personalizado', desde, hasta, agrupacion: agrupacionPorDefecto(desde, hasta) });
  }

  protected emitir(cambios: Partial<FiltrosEstadisticas>): void {
    this.cambiar.emit({ ...this.filtros(), ...cambios });
  }
}
