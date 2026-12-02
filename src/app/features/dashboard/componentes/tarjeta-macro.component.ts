import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { ResumenDiarioResponse } from '@core/models';
import { formatearNumero } from '@shared/pipes/formato';
import type { NsColorDato } from '@shared/ui/data/colores';
import { NsRingComponent } from '@shared/ui/data/ring.component';
import { type Macro, comidasQueMasAportan } from '../dashboard';

const DATOS: Record<Macro, { nombre: string; color: NsColorDato }> = {
  proteina: { nombre: 'Proteína', color: 'protein' },
  carbohidratos: { nombre: 'Hidratos', color: 'carbs' },
  grasa: { nombre: 'Grasa', color: 'fat' },
};

/**
 * Celda de un macro dentro del panel «Macronutrientes» del dashboard (DESIGN.md §7.4): anillo
 * con el porcentaje del objetivo en su color, consumido de objetivo, lo que falta (o cuánto se ha
 * pasado, en tono neutro) y las 2 comidas del día que más aportan (desde sm; en móvil se omiten
 * para que las tres celdas quepan en una fila).
 */
@Component({
  selector: 'app-tarjeta-macro',
  imports: [NsRingComponent],
  template: `
    <article class="ns-macro" [style.--ns-macro-color]="'var(--ns-data-' + datos().color + ')'">
      <h4 class="ns-macro__nombre"><span class="ns-macro__punto" aria-hidden="true"></span>{{ datos().nombre }}</h4>
      <ns-ring
        class="ns-macro__ring"
        [size]="84"
        [grosor]="8"
        [value]="consumido()"
        [max]="objetivo()"
        [color]="datos().color"
        unidad="g"
        [etiqueta]="datos().nombre + ': ' + n(consumido()) + ' de ' + n(objetivo()) + ' g'"
      >
        <span class="ns-macro__pct ns-tnum">{{ n(r().porcentajes[macro()]) }}<small>%</small></span>
      </ns-ring>
      <p class="ns-macro__cifra">
        <span class="ns-macro__valor ns-tnum">{{ n(consumido()) }}</span>
        <span class="ns-macro__de ns-tnum">/ {{ n(objetivo()) }} g</span>
      </p>
      <p class="ns-macro__resto">
        @if (restante() > 0) {
          Te faltan <strong class="ns-tnum">{{ n(restante()) }} g</strong>
        } @else if (consumido() > objetivo()) {
          <strong class="ns-tnum">{{ n(consumido() - objetivo()) }} g</strong> más de lo previsto
        } @else {
          Objetivo cubierto
        }
      </p>
      <div class="ns-macro__fuentes">
        <h5 class="ns-macro__overline">Principales fuentes</h5>
        @if (fuentes().length) {
          <ul class="ns-macro__lista" role="list">
            @for (f of fuentes(); track f.id) {
              <li>
                <span class="ns-macro__fuente">{{ f.etiqueta }}</span>
                <span class="ns-tnum">{{ n(f.gramos) }} g</span>
              </li>
            }
          </ul>
        } @else {
          <p class="ns-macro__vacia">Sin comidas todavía</p>
        }
      </div>
    </article>
  `,
  styles: `
    @use 'abstracts/breakpoints' as bp;

    :host {
      display: block;
      min-width: 0;
    }
    .ns-macro {
      display: flex;
      flex-direction: column;
      align-items: center;
      height: 100%;
      padding: var(--ns-space-3) var(--ns-space-2);
      border: 1px solid var(--ns-border);
      border-radius: var(--ns-radius-lg);
      // Un toque del color del macro arriba: se reconoce de un vistazo, sin depender solo de él.
      background:
        linear-gradient(180deg, color-mix(in srgb, var(--ns-macro-color) 9%, transparent) 0%, transparent 55%),
        var(--ns-surface-tile);
      text-align: center;
      transition: border-color var(--ns-duration-base) var(--ns-ease-out);
      &:hover {
        border-color: color-mix(in srgb, var(--ns-macro-color) 45%, transparent);
      }
      @include bp.up(sm) {
        padding: var(--ns-space-4) var(--ns-space-3);
      }
    }
    .ns-macro__nombre {
      display: flex;
      align-items: center;
      gap: var(--ns-space-2);
      margin: 0 0 var(--ns-space-3);
      color: var(--ns-text-secondary);
      font: 600 0.6875rem/1rem var(--ns-font-body);
      letter-spacing: 0.05em;
      text-transform: uppercase;
      @include bp.up(sm) {
        font-size: 0.75rem;
      }
    }
    .ns-macro__punto {
      width: 8px;
      height: 8px;
      border-radius: var(--ns-radius-full);
      background: var(--ns-macro-color);
    }
    // 68 px en móvil (tres por fila desde 320 px), 84 px desde sm.
    .ns-macro__ring {
      width: 68px !important;
      height: 68px !important;
      @include bp.up(sm) {
        width: 84px !important;
        height: 84px !important;
      }
    }
    .ns-macro__pct {
      color: var(--ns-text);
      font: 700 0.9375rem/1.25rem var(--ns-font-display);
      small {
        margin-left: 1px;
        color: var(--ns-text-secondary);
        font-size: 0.6875rem;
        font-weight: 600;
      }
      @include bp.up(sm) {
        font-size: 1.125rem;
      }
    }
    .ns-macro__cifra {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: center;
      column-gap: var(--ns-space-1);
      margin: var(--ns-space-3) 0 0;
    }
    .ns-macro__valor {
      color: var(--ns-text);
      font: 800 1.25rem/1.5rem var(--ns-font-display);
      letter-spacing: -0.01em;
      @include bp.up(sm) {
        font-size: 1.5rem;
        line-height: 2rem;
      }
    }
    .ns-macro__de {
      color: var(--ns-text-secondary);
      font-size: 0.75rem;
      @include bp.up(sm) {
        font-size: 0.8125rem;
      }
    }
    .ns-macro__resto {
      margin: 2px 0 0;
      color: var(--ns-text-secondary);
      font-size: 0.75rem;
      line-height: 1rem;
      strong {
        color: var(--ns-macro-color);
        font-weight: 700;
      }
      @include bp.up(sm) {
        font-size: 0.8125rem;
        line-height: 1.125rem;
      }
    }
    .ns-macro__fuentes {
      display: none;
      align-self: stretch;
      margin-top: auto;
      padding-top: var(--ns-space-3);
      text-align: start;
      @include bp.up(sm) {
        display: block;
      }
    }
    .ns-macro__overline {
      margin: var(--ns-space-3) 0 var(--ns-space-2);
      padding-top: var(--ns-space-3);
      border-top: 1px solid var(--ns-border);
      color: var(--ns-text-tertiary);
      font: 600 0.6875rem/1rem var(--ns-font-body);
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }
    .ns-macro__lista {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin: 0;
      padding: 0;
      list-style: none;
      li {
        display: flex;
        justify-content: space-between;
        gap: var(--ns-space-2);
        color: var(--ns-text);
        font-size: 0.8125rem;
        line-height: 1.25rem;
      }
    }
    .ns-macro__fuente {
      overflow: hidden;
      color: var(--ns-text-secondary);
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ns-macro__vacia {
      margin: 0;
      color: var(--ns-text-tertiary);
      font-size: 0.8125rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TarjetaMacroComponent {
  readonly macro = input.required<Macro>();
  readonly resumen = input.required<ResumenDiarioResponse>();

  protected readonly r = this.resumen;
  protected readonly n = formatearNumero;
  protected readonly datos = computed(() => DATOS[this.macro()]);
  protected readonly consumido = computed(() => this.r().consumido[this.macro()]);
  protected readonly objetivo = computed(() => this.r().objetivo[this.macro()]);
  protected readonly restante = computed(() => Math.max(0, this.r().restante[this.macro()]));
  protected readonly fuentes = computed(() => comidasQueMasAportan(this.r().comidas, this.macro()));
}
