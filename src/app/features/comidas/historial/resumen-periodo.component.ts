import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { formatearNumero } from '@shared/pipes/formato';

/** Resumen del periodo que calcula HistorialComidasStore. */
export interface ResumenPeriodo {
  diasRegistrados: number;
  comidas: number;
  mediaKcal: number;
  mediaProteina: number;
  mediaCarbohidratos: number;
  mediaGrasa: number;
}

/**
 * Resumen del periodo del historial de comidas: media diaria de kcal (de los días con comidas),
 * días registrados del periodo, comidas y reparto medio de la energía entre los macros (P y HC a
 * 4 kcal/g, G a 9 kcal/g). En ordenador va en la columna lateral; en móvil, compacto y con
 * etiquetas cortas (las largas quedan para lectores de pantalla).
 */
@Component({
  selector: 'app-resumen-periodo',
  template: `
    <section class="ns-resumen" [attr.aria-labelledby]="'ns-resumen-titulo'">
      <h2 class="ns-resumen__titulo" id="ns-resumen-titulo">Resumen del periodo</h2>
      <dl class="ns-resumen__datos">
        <div class="ns-resumen__dato ns-resumen__dato--marca">
          <dt>Media<span class="ns-largo">&nbsp;diaria</span><span class="ns-corto" aria-hidden="true">/día</span></dt>
          <dd>
            <span class="ns-resumen__cifra ns-tnum">{{ n(resumen().mediaKcal) }}</span>
            <span class="ns-resumen__u">&nbsp;kcal</span>
            <span class="ns-resumen__nota"> por día con comidas</span>
          </dd>
        </div>
        <div class="ns-resumen__dato">
          <dt>Días<span class="ns-largo">&nbsp;registrados</span></dt>
          <dd>
            <span class="ns-resumen__cifra ns-tnum">{{ resumen().diasRegistrados }}</span>
            <span class="ns-resumen__u">&nbsp;de {{ diasPeriodo() }}</span>
          </dd>
        </div>
        <div class="ns-resumen__dato">
          <dt>Comidas</dt>
          <dd>
            <span class="ns-resumen__cifra ns-tnum">{{ resumen().comidas }}</span>
            <span class="ns-resumen__u">&nbsp;registradas</span>
          </dd>
        </div>
      </dl>
      @if (reparto(); as r) {
        <div class="ns-resumen__reparto">
          <p class="ns-resumen__reparto-titulo">Reparto medio de la energía</p>
          <div class="ns-resumen__barra" aria-hidden="true">
            <span class="ns-p" [style.flex-grow]="r.p"></span>
            <span class="ns-hc" [style.flex-grow]="r.hc"></span>
            <span class="ns-g" [style.flex-grow]="r.g"></span>
          </div>
          <ul class="ns-resumen__leyenda ns-tnum" role="list">
            @for (m of leyenda(); track m.corto) {
              <li>
                <span class="ns-resumen__punto" [class]="'ns-resumen__punto ' + m.clase" aria-hidden="true"></span
                ><span class="ns-largo">{{ m.nombre }}</span
                ><span class="ns-corto" aria-hidden="true">{{ m.corto }}</span>
                <span class="ns-resumen__valor"
                  ><strong>{{ n(m.gramos) }} g</strong><span class="ns-resumen__pct"> · {{ m.pct }} %</span></span
                >
              </li>
            }
          </ul>
        </div>
      }
    </section>
  `,
  styles: `
    @use 'abstracts/breakpoints' as bp;
    @use 'abstracts/mixins' as m;

    :host {
      display: block;
    }
    // Etiquetas: completas desde md; en móvil, la corta (la larga queda para lectores de pantalla).
    .ns-corto {
      margin-right: 4px;
      @include bp.up(md) {
        display: none;
      }
    }
    .ns-largo {
      @include bp.down(md) {
        @include m.sr-only;
      }
    }
    .ns-resumen {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-3);
      padding: var(--ns-space-3);
      border: 1px solid var(--ns-border);
      border-radius: var(--ns-radius-xl);
      background: var(--ns-surface-tinted);
      @include bp.up(md) {
        gap: var(--ns-space-4);
        padding: var(--ns-space-5);
      }
    }
    .ns-resumen__titulo {
      margin: 0;
      font: 700 1rem/1.5rem var(--ns-font-display);
      @include bp.down(md) {
        @include m.sr-only;
      }
    }
    .ns-resumen__datos {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--ns-space-2);
      margin: 0;
      @include bp.up(xl) {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .ns-resumen__dato {
      min-width: 0;
      padding: var(--ns-space-2) var(--ns-space-3);
      border: 1px solid var(--ns-border);
      border-radius: var(--ns-radius-lg);
      background: var(--ns-surface-tile);
      @include bp.up(md) {
        padding: var(--ns-space-3);
      }
      dt {
        color: var(--ns-text-secondary);
        font: 600 0.6875rem/1rem var(--ns-font-body);
        letter-spacing: 0.05em;
        text-transform: uppercase;
      }
      dd {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        margin: var(--ns-space-1) 0 0;
      }
    }
    .ns-resumen__dato--marca {
      border-color: var(--ns-brand-border);
      background: var(--ns-brand-bg);
      .ns-resumen__cifra {
        color: var(--ns-brand);
      }
    }
    .ns-resumen__cifra {
      color: var(--ns-text);
      font: 800 1.25rem/1.75rem var(--ns-font-display);
      letter-spacing: -0.01em;
      @include bp.up(md) {
        font-size: 1.5rem;
        line-height: 2rem;
      }
    }
    .ns-resumen__u,
    .ns-resumen__nota {
      color: var(--ns-text-tertiary);
      font-size: 0.75rem;
    }
    .ns-resumen__nota {
      flex-basis: 100%;
      font-size: 0.6875rem;
      line-height: 1rem;
      @include bp.down(md) {
        display: none;
      }
    }
    .ns-resumen__reparto {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-2);
      padding-top: var(--ns-space-3);
      border-top: 1px solid var(--ns-border);
    }
    .ns-resumen__reparto-titulo {
      margin: 0;
      color: var(--ns-text-secondary);
      font: 600 0.6875rem/1rem var(--ns-font-body);
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }
    .ns-resumen__barra {
      display: flex;
      gap: 3px;
      height: 10px;
      overflow: hidden;
      border-radius: var(--ns-radius-full);
      > span {
        flex-basis: 0;
        min-width: 4px;
        border-radius: var(--ns-radius-full);
      }
    }
    .ns-p {
      background: var(--ns-data-protein);
    }
    .ns-hc {
      background: var(--ns-data-carbs);
    }
    .ns-g {
      background: var(--ns-data-fat);
    }
    .ns-resumen__punto {
      display: inline-block;
      width: 7px;
      height: 7px;
      margin-right: 4px;
      border-radius: var(--ns-radius-full);
    }
    .ns-resumen__leyenda {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--ns-space-1) var(--ns-space-2);
      margin: 0;
      padding: 0;
      color: var(--ns-text-secondary);
      font-size: 0.75rem;
      line-height: 1.125rem;
      list-style: none;
      li {
        white-space: nowrap;
      }
      // Muy estrecho (< 400 px): el % ya lo dice la barra; queda solo para lectores de pantalla.
      @media (max-width: 399.98px) {
        .ns-resumen__pct {
          @include m.sr-only;
        }
      }
      strong {
        color: var(--ns-text);
        font-weight: 700;
      }
      // md–xl: punto y nombre en una línea; "107 g · 24 %" debajo, alineado con el nombre.
      @include bp.up(md) {
        li {
          display: grid;
          grid-template-columns: auto minmax(0, 1fr);
          align-items: center;
        }
        .ns-resumen__valor {
          grid-column: 2;
        }
      }
      // xl (columna lateral): una fila por macro, con el valor a la derecha.
      @include bp.up(xl) {
        grid-template-columns: minmax(0, 1fr);
        li {
          display: flex;
          gap: var(--ns-space-1);
        }
        .ns-resumen__valor {
          margin-left: auto;
        }
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResumenPeriodoComponent {
  readonly resumen = input.required<ResumenPeriodo>();
  /** Días del periodo cargado ("6 de 30"). */
  readonly diasPeriodo = input.required<number>();

  protected readonly n = formatearNumero;

  /** % de la energía media de cada macro; null si no hay energía. */
  protected readonly reparto = computed(() => {
    const r = this.resumen();
    const p = r.mediaProteina * 4;
    const hc = r.mediaCarbohidratos * 4;
    const g = r.mediaGrasa * 9;
    const total = p + hc + g;
    if (!total) return null;
    const pct = (v: number) => Math.round((v / total) * 100);
    return { p: pct(p), hc: pct(hc), g: pct(g) };
  });

  protected readonly leyenda = computed(() => {
    const r = this.resumen();
    const pct = this.reparto() ?? { p: 0, hc: 0, g: 0 };
    return [
      { nombre: 'Proteína', corto: 'P', clase: 'ns-p', gramos: r.mediaProteina, pct: pct.p },
      { nombre: 'Hidratos', corto: 'HC', clase: 'ns-hc', gramos: r.mediaCarbohidratos, pct: pct.hc },
      { nombre: 'Grasa', corto: 'G', clase: 'ns-g', gramos: r.mediaGrasa, pct: pct.g },
    ];
  });
}
