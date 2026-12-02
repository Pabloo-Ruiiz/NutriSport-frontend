import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { formatearNumero } from '@shared/pipes/formato';
import { NsProgressBarComponent } from '@shared/ui/data/progress-bar.component';
import { NsBadgeComponent } from '@shared/ui/feedback/badge.component';
import type { Estimacion } from './comida-editor.store';

/**
 * Totales de la comida en construcción: kcal en grande, barra con el reparto de la energía y, por
 * macro, gramos y mini barra (su parte de la energía). Lleva "Estimación" mientras no los haya calculado el servidor.
 */
@Component({
  selector: 'app-totales-comida',
  imports: [NsBadgeComponent, NsProgressBarComponent],
  template: `
    <div class="ns-totales__cabecera">
      <p class="ns-totales__kcal">
        <span class="ns-totales__cifra ns-tnum">{{ formatear(totales().kcal) }}</span>
        <span class="ns-totales__unidad">kcal</span>
      </p>
      @if (totales().esEstimacion) {
        <ns-badge icon="info">Estimación</ns-badge>
      } @else {
        <ns-badge variant="success" icon="circle-check">Calculado</ns-badge>
      }
    </div>
    <!-- Reparto de la energía entre los macros (decorativo: las cifras están debajo). -->
    <div class="ns-totales__reparto" aria-hidden="true">
      @for (m of macros(); track m.nombre) {
        <span [class]="'ns-totales__trozo ns-totales__trozo--' + m.color" [style.flex-grow]="m.kcal"></span>
      }
    </div>
    <ul class="ns-totales__macros" role="list">
      @for (m of macros(); track m.nombre) {
        <li class="ns-totales__macro">
          <span class="ns-totales__macro-nombre">
            <span [class]="'ns-totales__punto ns-totales__trozo--' + m.color" aria-hidden="true"></span>{{ m.nombre }}
          </span>
          <span class="ns-totales__gramos ns-tnum">{{ formatear(m.gramos, 1) }} g</span>
          <ns-progress-bar
            class="ns-totales__barra"
            [value]="m.kcal"
            [max]="totalKcalMacros()"
            [color]="m.color"
            [alto]="4"
            unidad="kcal"
            [etiqueta]="m.nombre + ': ' + formatear(m.gramos, 1) + ' g'"
          />
        </li>
      }
    </ul>
    @if (totales().esEstimacion) {
      <p class="ns-totales__nota">Calculado con los valores por 100 g. Al guardar verás el cálculo final.</p>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-3);
      padding: var(--ns-space-4);
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-lg);
      background:
        radial-gradient(90% 120% at 0% 0%, rgba(50, 213, 131, 0.14), rgba(50, 213, 131, 0) 60%), var(--ns-surface-tile);
    }
    .ns-totales__cabecera {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--ns-space-3);
    }
    .ns-totales__kcal {
      display: flex;
      align-items: baseline;
      gap: var(--ns-space-1);
      margin: 0;
    }
    .ns-totales__cifra {
      color: var(--ns-text);
      font: 800 2rem/2.25rem var(--ns-font-display);
      letter-spacing: -0.02em;
    }
    .ns-totales__unidad {
      color: var(--ns-text-secondary);
      font-weight: 600;
    }
    .ns-totales__reparto {
      display: flex;
      gap: 3px;
      height: 8px;
      overflow: hidden;
      border-radius: var(--ns-radius-full);
      background: var(--ns-surface-sunken);
    }
    .ns-totales__trozo {
      flex-basis: 0;
      border-radius: var(--ns-radius-full);
    }
    .ns-totales__trozo--protein {
      background: var(--ns-data-protein);
    }
    .ns-totales__trozo--carbs {
      background: var(--ns-data-carbs);
    }
    .ns-totales__trozo--fat {
      background: var(--ns-data-fat);
    }
    .ns-totales__macros {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--ns-space-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .ns-totales__macro {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .ns-totales__macro-nombre {
      display: flex;
      align-items: center;
      gap: 5px;
      color: var(--ns-text-secondary);
      font: 600 0.6875rem/1rem var(--ns-font-body);
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .ns-totales__punto {
      width: 7px;
      height: 7px;
      border-radius: 50%;
    }
    .ns-totales__gramos {
      font: 800 1rem/1.375rem var(--ns-font-display);
    }
    .ns-totales__barra {
      margin-top: var(--ns-space-1);
    }
    .ns-totales__nota {
      margin: 0;
      color: var(--ns-text-tertiary);
      font-size: 0.75rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TotalesComidaComponent {
  readonly totales = input.required<Estimacion>();

  protected readonly formatear = formatearNumero;
  protected readonly macros = computed(() => {
    const t = this.totales();
    return [
      { nombre: 'Proteína', gramos: t.proteina, kcal: t.proteina * 4, color: 'protein' as const },
      { nombre: 'Hidratos', gramos: t.carbohidratos, kcal: t.carbohidratos * 4, color: 'carbs' as const },
      { nombre: 'Grasa', gramos: t.grasa, kcal: t.grasa * 9, color: 'fat' as const },
    ];
  });
  /** Las barras muestran la parte de cada macro en la energía de los tres. */
  protected readonly totalKcalMacros = computed(() =>
    Math.max(
      1,
      this.macros().reduce((s, m) => s + m.kcal, 0),
    ),
  );
}
