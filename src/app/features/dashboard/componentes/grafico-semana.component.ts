import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { EChartsOption } from 'echarts';

import { desdeFechaApi } from '@core/util/fechas';
import { TOKENS } from '@shared/design/tokens';
import { formatearNumero } from '@shared/pipes/formato';
import { NS_CARD } from '@shared/ui/card/card.component';
import { NsChartComponent } from '@shared/ui/data/chart.component';
import type { DiaSemanaKcal } from '../dashboard';

const DIA_CORTO = new Intl.DateTimeFormat('es-ES', { weekday: 'short' });
const DIA_LARGO = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

/** "Lun", "Mar"… y "Hoy". */
export function etiquetaDia(fecha: string, hoy: string): string {
  if (fecha === hoy) return 'Hoy';
  const corto = DIA_CORTO.format(desdeFechaApi(fecha)).replace('.', '');
  return corto.charAt(0).toUpperCase() + corto.slice(1);
}

/** Relleno de una barra: degradado vertical del verde claro al verde del logotipo. */
function barra(destacada: boolean): object {
  const [arriba, abajo] = destacada
    ? [TOKENS.kcal, 'rgba(11, 154, 93, 0.55)']
    : ['rgba(71, 205, 137, 0.55)', 'rgba(11, 154, 93, 0.18)'];
  return {
    type: 'linear',
    x: 0,
    y: 0,
    x2: 0,
    y2: 1,
    colorStops: [
      { offset: 0, color: arriba },
      { offset: 1, color: abajo },
    ],
  };
}

/**
 * Opciones del gráfico semanal: barras de kcal consumidas (sin barra en los días sin comidas), una
 * marca horizontal del objetivo de cada día y un punto bajo el eje en los días de entreno. La
 * leyenda incluye "Día de entreno" (serie sin datos) para que el punto tenga su texto.
 */
export function opcionesSemana(dias: readonly DiaSemanaKcal[], hoy: string): EChartsOption {
  const etiquetas = dias.map((d) => etiquetaDia(d.fecha, hoy));
  return {
    legend: {
      data: [
        { name: 'Consumido', icon: 'circle', itemStyle: { color: TOKENS.kcal } },
        { name: 'Objetivo', icon: 'rect' },
        { name: 'Día de entreno', icon: 'circle' },
      ],
    },
    grid: { top: 40, bottom: 8 },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (p: unknown) => {
        const i = (p as { dataIndex: number }[])[0]?.dataIndex ?? 0;
        const d = dias[i];
        const lineas = [
          `<strong>${DIA_LARGO.format(desdeFechaApi(d.fecha))}</strong>`,
          `Consumido: ${formatearNumero(d.consumido)} kcal`,
          `Objetivo: ${d.objetivo === null ? '—' : formatearNumero(d.objetivo) + ' kcal'}`,
        ];
        if (d.entreno) lineas.push('Día de entreno');
        return lineas.join('<br>');
      },
    },
    xAxis: {
      type: 'category',
      data: etiquetas,
      axisLabel: {
        interval: 0,
        formatter: (valor: string, i: number) =>
          `{${valor === 'Hoy' ? 'hoy' : 'dia'}|${valor}}\n{${dias[i]?.entreno ? 'entreno' : 'sin'}|●}`,
        rich: {
          dia: { fontSize: 12, color: TOKENS.textTertiary, lineHeight: 18 },
          hoy: { fontSize: 12, color: TOKENS.texto, fontWeight: 600, lineHeight: 18 },
          entreno: { fontSize: 12, color: TOKENS.actividad, lineHeight: 14 },
          sin: { fontSize: 12, color: 'transparent', lineHeight: 14 },
        },
      },
    },
    yAxis: { type: 'value', splitNumber: 3 },
    series: [
      {
        name: 'Consumido',
        type: 'bar',
        barWidth: '42%',
        barMaxWidth: 44,
        // Degradado verde de marca; el día que se ve, más intenso que el resto.
        itemStyle: {
          borderRadius: [6, 6, 2, 2],
          color: (p: { dataIndex: number }) => barra(etiquetas[p.dataIndex] === 'Hoy'),
        },
        emphasis: { itemStyle: { color: barra(true) } },
        data: dias.map((d) => (d.conComidas ? Math.round(d.consumido) : null)),
      },
      {
        name: 'Objetivo',
        type: 'scatter',
        symbol: 'rect',
        symbolSize: [34, 3],
        itemStyle: { color: TOKENS.linea },
        z: 3,
        data: dias.map((d) => (d.objetivo === null ? null : Math.round(d.objetivo))),
      },
      // Solo para la leyenda: el punto de entreno se pinta en el eje.
      { name: 'Día de entreno', type: 'scatter', itemStyle: { color: TOKENS.actividad }, data: [] },
    ],
  };
}

/**
 * Energía de la semana (DESIGN.md §7.4): kcal consumidas por día frente al objetivo de cada día
 * (que cambia con los entrenamientos), con los días de entreno señalados en el eje. Para lectores
 * de pantalla, un resumen en el aria-label y la tabla con los datos.
 */
@Component({
  selector: 'app-grafico-semana',
  imports: [NS_CARD, NsChartComponent],
  template: `
    <ns-card>
      <h3 nsCardTitulo>Energía esta semana</h3>
      <p nsCardSubtitulo>Consumido frente al objetivo de cada día (cambia con tus entrenamientos)</p>
      <div class="ns-semana">
        <dl class="ns-semana__datos">
          <div class="ns-semana__dato ns-semana__dato--marca">
            <dt>Media diaria</dt>
            <dd>
              <span class="ns-tnum">{{ media() !== null ? n(media()) : '—' }}</span>
              <span class="ns-semana__u">kcal</span>
            </dd>
          </div>
          <div class="ns-semana__dato">
            <dt>Días en objetivo</dt>
            <dd>
              <span class="ns-tnum">{{ enObjetivo() }}</span><span class="ns-semana__u">/ {{ conComidas() }}</span>
            </dd>
          </div>
          <div class="ns-semana__dato">
            <dt>Días con registro</dt>
            <dd>
              <span class="ns-tnum">{{ conComidas() }}</span><span class="ns-semana__u">/ 7</span>
            </dd>
          </div>
          <div class="ns-semana__dato">
            <dt><span class="ns-semana__punto" aria-hidden="true"></span>Días de entreno</dt>
            <dd>
              <span class="ns-tnum">{{ entrenos() }}</span>
            </dd>
          </div>
        </dl>
        <div class="ns-semana__grafico">
          <ns-chart [options]="opciones()" [ariaLabel]="resumen()" [altura]="260" [loading]="!dias()">
            <table>
              <caption>
                Energía por día de la semana
              </caption>
              <thead>
                <tr>
                  <th scope="col">Día</th>
                  <th scope="col">Consumido</th>
                  <th scope="col">Objetivo</th>
                  <th scope="col">Entreno</th>
                </tr>
              </thead>
              <tbody>
                @for (d of dias() ?? []; track d.fecha) {
                  <tr>
                    <th scope="row">{{ largo(d.fecha) }}</th>
                    <td>{{ d.conComidas ? n(d.consumido) + ' kcal' : 'Sin comidas' }}</td>
                    <td>{{ d.objetivo === null ? '—' : n(d.objetivo) + ' kcal' }}</td>
                    <td>{{ d.entreno ? 'Sí' : 'No' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </ns-chart>
        </div>
      </div>
    </ns-card>
  `,
  styles: `
    @use 'abstracts/breakpoints' as bp;

    :host {
      display: block;
    }
    // Indicadores sobre el gráfico: 2 × 2 en móvil, fila de 4 desde md.
    .ns-semana {
      display: grid;
      gap: var(--ns-space-4);
    }
    .ns-semana__grafico {
      min-width: 0;
    }
    .ns-semana__datos {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--ns-space-2);
      margin: 0;
      @include bp.up(md) {
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: var(--ns-space-3);
      }
    }
    .ns-semana__dato {
      padding: var(--ns-space-3);
      border: 1px solid var(--ns-border);
      border-radius: var(--ns-radius-lg);
      background: var(--ns-surface-tile);
      dt {
        display: flex;
        align-items: center;
        gap: var(--ns-space-2);
        color: var(--ns-text-secondary);
        font: 600 0.6875rem/1rem var(--ns-font-body);
        letter-spacing: 0.05em;
        text-transform: uppercase;
      }
      dd {
        margin: var(--ns-space-1) 0 0;
        color: var(--ns-text);
        font: 800 1.25rem/1.75rem var(--ns-font-display);
        letter-spacing: -0.01em;
      }
    }
    .ns-semana__dato--marca {
      border-color: var(--ns-brand-border);
      background: var(--ns-brand-bg);
      dd {
        color: var(--ns-brand);
      }
    }
    .ns-semana__u {
      margin-left: var(--ns-space-1);
      color: var(--ns-text-tertiary);
      font: 500 0.8125rem/1rem var(--ns-font-body);
    }
    .ns-semana__punto {
      width: 8px;
      height: 8px;
      border-radius: var(--ns-radius-full);
      background: var(--ns-data-activity);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GraficoSemanaComponent {
  /** Los 7 días (lunes a domingo); null mientras cargan. */
  readonly dias = input.required<DiaSemanaKcal[] | null>();
  readonly hoy = input.required<string>();

  protected readonly n = formatearNumero;
  protected readonly opciones = computed(() => opcionesSemana(this.dias() ?? [], this.hoy()));
  /** Media de los días con comidas. */
  protected readonly media = computed(() => {
    const con = (this.dias() ?? []).filter((d) => d.conComidas);
    return con.length ? con.reduce((s, d) => s + d.consumido, 0) / con.length : null;
  });
  protected readonly conComidas = computed(() => (this.dias() ?? []).filter((d) => d.conComidas).length);
  protected readonly entrenos = computed(() => (this.dias() ?? []).filter((d) => d.entreno).length);
  /** Días con comidas cuya energía queda en ±10 % de su objetivo (mismo criterio que §7.14). */
  protected readonly enObjetivo = computed(
    () =>
      (this.dias() ?? []).filter(
        (d) => d.conComidas && d.objetivo && Math.abs(d.consumido - d.objetivo) <= d.objetivo * 0.1,
      ).length,
  );
  protected readonly resumen = computed(() => {
    const dias = this.dias();
    if (!dias) return 'Cargando la energía de la semana';
    const con = dias.filter((d) => d.conComidas).length;
    const entreno = dias.filter((d) => d.entreno).length;
    const media = this.media();
    return (
      `Energía esta semana: ${con} de 7 días con comidas` +
      (media !== null ? `, media de ${formatearNumero(media)} kcal` : '') +
      `; ${entreno} ${entreno === 1 ? 'día' : 'días'} de entreno. Detalle en la tabla.`
    );
  });

  protected largo(fecha: string): string {
    return DIA_LARGO.format(desdeFechaApi(fecha));
  }
}
