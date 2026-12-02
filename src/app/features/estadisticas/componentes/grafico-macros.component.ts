import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { EstadisticasResponse } from '@core/models';
import { formatearNumero } from '@shared/pipes/formato';
import { NS_CARD } from '@shared/ui/card/card.component';
import { NsChartComponent } from '@shared/ui/data/chart.component';
import { opcionesMacros, tablaMacros, periodosSinRegistro } from '../opciones-graficos';
import { TablaGraficoComponent } from './tabla-grafico.component';

/** Macronutrientes por periodo en barras apiladas (gramos de media diaria). */
@Component({
  selector: 'app-grafico-macros',
  imports: [NS_CARD, NsChartComponent, TablaGraficoComponent],
  template: `
    <ns-card>
      <h3 nsCardTitulo>Macronutrientes</h3>
      <p nsCardSubtitulo>Gramos de media diaria por {{ periodo() }}</p>
      <ns-chart [options]="opciones()" [ariaLabel]="resumen()" [altura]="280">
        <app-tabla-grafico [tabla]="tabla()" />
      </ns-chart>
      @if (sinRegistro(); as n) {
        <p class="ns-graf__sin">
          <span class="ns-graf__sin-muestra" aria-hidden="true"></span>
          {{ n }} {{ n === 1 ? 'periodo' : 'periodos' }} sin comidas registradas (franja sombreada): no cuentan como 0.
        </p>
      }
    </ns-card>
  `,
  styles: `
    :host {
      display: block;
    }
    .ns-graf__sin {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0;
      color: var(--ns-text-tertiary);
      font-size: 0.75rem;
      line-height: 1rem;
    }
    .ns-graf__sin-muestra {
      width: 14px;
      height: 10px;
      border: 1px dashed var(--ns-border-tinted);
      border-radius: 3px;
      background: rgba(120, 214, 168, 0.07);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GraficoMacrosComponent {
  readonly estadisticas = input.required<EstadisticasResponse>();
  protected readonly sinRegistro = computed(() => periodosSinRegistro(this.estadisticas()));

  protected readonly opciones = computed(() => opcionesMacros(this.estadisticas()));
  protected readonly tabla = computed(() => tablaMacros(this.estadisticas()));
  protected readonly periodo = computed(
    () => ({ DIA: 'día', SEMANA: 'semana', MES: 'mes' })[this.estadisticas().agrupacion],
  );
  protected readonly resumen = computed(() => {
    const m = this.estadisticas().mediaDiaria;
    return (
      `Macronutrientes por ${this.periodo()}: de media ${formatearNumero(m.proteina)} g de proteína, ` +
      `${formatearNumero(m.carbohidratos)} g de carbohidratos y ${formatearNumero(m.grasa)} g de grasa al día. ` +
      'Detalle en la tabla.'
    );
  });
}
