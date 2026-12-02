import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { ResumenDiarioResponse } from '@core/models';
import { formatearNumero } from '@shared/pipes/formato';
import { NS_CARD } from '@shared/ui/card/card.component';
import { NsRingComponent } from '@shared/ui/data/ring.component';
import { NsBadgeComponent } from '@shared/ui/feedback/badge.component';

/** Margen para el badge "En objetivo" (§7.14: días en objetivo = energía en ±10 %). */
const MARGEN_OBJETIVO = 0.1;

/**
 * Tarjeta héroe de energía (DESIGN.md §7.4): anillo con las kcal restantes en el centro (o "+X
 * kcal" si se ha pasado, en tono neutro) y anillo interior con el gasto del entrenamiento;
 * desglose consumido / objetivo / entreno / base (objetivo − entreno) en celdas, y una barra de
 * avance del día con el porcentaje del objetivo.
 *
 * Según el ancho de la propia tarjeta (container queries): anillo a la izquierda y desglose en lista
 * a la derecha; en tarjetas muy anchas (md–xl, a todo el ancho), el desglose pasa a celdas 2 × 2.
 */
@Component({
  selector: 'app-tarjeta-energia',
  imports: [NS_CARD, NsBadgeComponent, NsRingComponent],
  template: `
    <ns-card class="ns-energia">
      <h3 nsCardTitulo>{{ titulo() }}</h3>
      <p nsCardSubtitulo>{{ r().kcalEntreno > 0 ? 'Objetivo ajustado con tu entrenamiento' : 'Objetivo del día' }}</p>
      @if (enObjetivo()) {
        <ns-badge nsCardAcciones variant="success" icon="check">En objetivo</ns-badge>
      }

      <div class="ns-energia__cuerpo">
        <div class="ns-energia__anillo">
          <ns-ring
            class="ns-energia__ring"
            [size]="tamano"
            [grosor]="16"
            [value]="r().consumido.kcal"
            [max]="r().objetivo.kcal"
            color="kcal"
            unidad="kcal"
            etiqueta="Energía consumida"
            [valueInterior]="r().kcalEntreno > 0 ? r().kcalEntreno : undefined"
            [maxInterior]="r().objetivo.kcal"
            etiquetaInterior="Gasto del entrenamiento"
            [mostrarExceso]="false"
          >
            @if (exceso() > 0) {
              <span class="ns-energia__caption">Más de lo previsto</span>
              <span class="ns-energia__cifra ns-tnum">+{{ n(exceso()) }}</span>
              <span class="ns-energia__de">kcal</span>
            } @else {
              <span class="ns-energia__caption">Restantes</span>
              <span class="ns-energia__cifra ns-tnum">{{ n(r().restante.kcal) }}</span>
              <span class="ns-energia__de">de {{ n(r().objetivo.kcal) }} kcal</span>
            }
          </ns-ring>
        </div>

        <dl class="ns-energia__desglose">
          <div class="ns-energia__dato ns-energia__dato--kcal">
            <dt><span class="ns-energia__punto ns-energia__punto--kcal" aria-hidden="true"></span>Consumido</dt>
            <dd>
              <span class="ns-tnum">{{ n(r().consumido.kcal) }}</span> <span class="ns-energia__u">kcal</span>
            </dd>
          </div>
          <div class="ns-energia__dato">
            <dt><span class="ns-energia__punto ns-energia__punto--objetivo" aria-hidden="true"></span>Objetivo</dt>
            <dd>
              <span class="ns-tnum">{{ n(r().objetivo.kcal) }}</span> <span class="ns-energia__u">kcal</span>
            </dd>
          </div>
          <div class="ns-energia__dato">
            <dt><span class="ns-energia__punto ns-energia__punto--entreno" aria-hidden="true"></span>Entreno</dt>
            <dd>
              <span class="ns-tnum">+{{ n(r().kcalEntreno) }}</span> <span class="ns-energia__u">kcal</span>
            </dd>
          </div>
          <div class="ns-energia__dato">
            <dt><span class="ns-energia__punto ns-energia__punto--base" aria-hidden="true"></span>Base</dt>
            <dd>
              <span class="ns-tnum">{{ n(base()) }}</span> <span class="ns-energia__u">kcal</span>
            </dd>
          </div>
        </dl>
      </div>

      <div class="ns-energia__avance" aria-hidden="true">
        <div class="ns-energia__avance-pista">
          <span class="ns-energia__avance-relleno" [style.transform]="'scaleX(' + fraccion() + ')'"></span>
        </div>
        <span class="ns-energia__avance-texto ns-tnum">{{ n(pct()) }} % del objetivo</span>
      </div>
    </ns-card>
  `,
  styles: `
    @use 'abstracts/mixins' as m;

    :host {
      display: block;
    }
    .ns-energia {
      height: 100%;
    }
    // ns-card proyecta el contenido en su cuerpo: la barra de avance queda abajo del todo.
    // ns-card proyecta el contenido en su cuerpo: la barra de avance queda abajo del todo. El
    // cuerpo es un contenedor: la disposición depende del ancho de la tarjeta, no del de la ventana.
    .ns-energia ::ng-deep .ns-card__cuerpo {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: var(--ns-space-4);
      container: energia / inline-size;
    }
    .ns-energia__cuerpo {
      display: grid;
      flex: 1;
      grid-template-columns: auto minmax(0, 1fr);
      align-items: center;
      gap: var(--ns-space-4);
      @container energia (min-width: 400px) {
        gap: var(--ns-space-6);
      }
    }
    .ns-energia__anillo {
      position: relative;
      display: grid;
      place-items: center;
      // Halo verde detrás del anillo: profundidad sin sombra.
      &::before {
        content: '';
        position: absolute;
        inset: 10%;
        border-radius: 50%;
        background: radial-gradient(closest-side, rgba(50, 213, 131, 0.14), rgba(50, 213, 131, 0));
      }
    }
    // El tamaño sale de CSS (el SVG escala con su viewBox): 148 px en tarjetas estrechas, 196 px en anchas.
    .ns-energia__ring {
      width: 148px !important;
      height: 148px !important;
      @container energia (min-width: 400px) {
        width: 196px !important;
        height: 196px !important;
      }
    }
    .ns-energia__caption {
      color: var(--ns-text-secondary);
      font: 600 0.6875rem/1rem var(--ns-font-body);
      letter-spacing: 0.06em;
      text-transform: uppercase;
      @container energia (min-width: 400px) {
        font-size: 0.75rem;
      }
    }
    .ns-energia__cifra {
      color: var(--ns-text);
      font: 800 1.625rem/2rem var(--ns-font-display);
      letter-spacing: -0.02em;
      @container energia (min-width: 400px) {
        font-size: 2.25rem;
        line-height: 2.75rem;
      }
    }
    .ns-energia__de {
      color: var(--ns-text-secondary);
      font-size: 0.75rem;
      text-align: center;
      @container energia (min-width: 400px) {
        font-size: 0.8125rem;
      }
    }

    // Desglose: lista (etiqueta · cifra) junto al anillo; en tarjetas muy anchas, 4 celdas en fila.
    .ns-energia__desglose {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--ns-space-2);
      margin: 0;
      @container energia (min-width: 400px) {
        gap: var(--ns-space-3);
      }
      @container energia (min-width: 680px) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    // Muy estrecha (móvil de 360 px): etiqueta encima de la cifra; desde 320 px, en la misma línea.
    .ns-energia__dato {
      display: flex;
      flex-direction: column;
      gap: 0;
      min-width: 0;
      @container energia (min-width: 320px) {
        flex-direction: row;
        align-items: baseline;
        justify-content: space-between;
        gap: var(--ns-space-2);
      }
      padding-bottom: var(--ns-space-2);
      border-bottom: 1px solid var(--ns-border);
      &:last-child {
        padding-bottom: 0;
        border-bottom: 0;
      }
      @container energia (min-width: 400px) {
        padding: var(--ns-space-2) var(--ns-space-3);
        border: 1px solid var(--ns-border);
        border-radius: var(--ns-radius-lg);
        background: var(--ns-surface-tile);
        &:last-child {
          padding-bottom: var(--ns-space-2);
          border-bottom: 1px solid var(--ns-border);
        }
      }
      @container energia (min-width: 680px) {
        flex-direction: column;
        gap: var(--ns-space-1);
        padding: var(--ns-space-3) var(--ns-space-4);
        &:last-child {
          padding-bottom: var(--ns-space-3);
        }
      }
    }
    .ns-energia__dato--kcal {
      @container energia (min-width: 400px) {
        border-color: var(--ns-brand-border);
        background: var(--ns-brand-bg);
      }
    }
    .ns-energia__dato dt {
      display: flex;
      align-items: center;
      gap: var(--ns-space-2);
      min-width: 0;
      color: var(--ns-text-secondary);
      font: 600 0.6875rem/1rem var(--ns-font-body);
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }
    .ns-energia__dato dd {
      margin: 0;
      white-space: nowrap;
      font: 700 1rem/1.375rem var(--ns-font-display);
      @container energia (min-width: 400px) {
        font-size: 1.25rem;
        line-height: 1.75rem;
      }
    }
    .ns-energia__u {
      color: var(--ns-text-tertiary);
      font: 500 0.75rem/1rem var(--ns-font-body);
    }
    .ns-energia__punto {
      flex-shrink: 0;
      width: 8px;
      height: 8px;
      border-radius: var(--ns-radius-full);
    }
    .ns-energia__punto--kcal {
      background: var(--ns-data-kcal);
    }
    .ns-energia__punto--objetivo {
      background: var(--ns-text-secondary);
    }
    .ns-energia__punto--entreno {
      background: var(--ns-data-activity);
    }
    .ns-energia__punto--base {
      border: 2px solid var(--ns-text-secondary);
    }

    // Avance del día (decorativo: el anillo ya es el progressbar accesible).
    .ns-energia__avance {
      display: flex;
      align-items: center;
      gap: var(--ns-space-3);
    }
    .ns-energia__avance-pista {
      flex: 1;
      height: 6px;
      overflow: hidden;
      border-radius: var(--ns-radius-full);
      background: var(--ns-surface-sunken);
    }
    .ns-energia__avance-relleno {
      display: block;
      height: 100%;
      border-radius: inherit;
      background: linear-gradient(90deg, var(--ns-brand-strong), var(--ns-brand));
      transform-origin: left center;
      transition: transform var(--ns-duration-slow) var(--ns-ease-out);
      @include m.reduced-motion {
        transition: none;
      }
    }
    .ns-energia__avance-texto {
      flex-shrink: 0;
      color: var(--ns-text-secondary);
      font: 600 0.75rem/1rem var(--ns-font-body);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TarjetaEnergiaComponent {
  readonly resumen = input.required<ResumenDiarioResponse>();
  readonly titulo = input('Energía de hoy');

  /** Lado de referencia del SVG; el tamaño real lo fija el CSS según el ancho. */
  protected readonly tamano = 196;
  protected readonly r = this.resumen;
  protected readonly n = formatearNumero;
  protected readonly base = computed(() => this.r().objetivo.kcal - this.r().kcalEntreno);
  protected readonly exceso = computed(() => Math.max(0, this.r().excesoKcal ?? 0));
  protected readonly pct = computed(() => {
    const { consumido, objetivo } = this.r();
    return objetivo.kcal > 0 ? Math.round((consumido.kcal / objetivo.kcal) * 100) : 0;
  });
  protected readonly fraccion = computed(() => Math.min(1, this.pct() / 100));
  protected readonly enObjetivo = computed(() => {
    const { consumido, objetivo } = this.r();
    return objetivo.kcal > 0 && Math.abs(consumido.kcal - objetivo.kcal) <= objetivo.kcal * MARGEN_OBJETIVO;
  });
}
