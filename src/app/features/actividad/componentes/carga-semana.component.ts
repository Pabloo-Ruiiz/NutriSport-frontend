import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { hoyLocal } from '@core/util/fechas';
import { formatearNumero } from '@shared/pipes/formato';
import type { DiaCarga } from '../actividad';

/** Escala mínima de las barras: una semana suave no llena el gráfico. */
const MINUTOS_ESCALA_MIN = 60;

/**
 * Carga por día (DESIGN.md §7.13): barras CSS (sin ECharts) de lunes a domingo con un tramo por
 * entrenamiento. La intensidad se distingue por color Y por patrón (baja: verde con puntos, media:
 * ámbar con rayas, alta: coral liso); lo planificado va hueco con borde discontinuo. Hoy se resalta
 * con una columna verde. Cada día lleva su descripción en texto para lectores de pantalla.
 */
@Component({
  selector: 'app-carga-semana',
  template: `
    <div class="ns-carga__resumen ns-tnum">
      <span
        ><strong>{{ n(totales().realizados) }}</strong> min realizados</span
      >
      @if (totales().planificados) {
        <span class="ns-carga__resumen-plan"
          ><strong>{{ n(totales().planificados) }}</strong> min planificados</span
        >
      }
    </div>
    <ol class="ns-carga" role="list">
      @for (d of dias(); track d.fecha) {
        <li class="ns-carga__dia" [class.ns-carga__dia--hoy]="d.fecha === hoy">
          <span class="ns-sr-only">{{ d.descripcion }}</span>
          <span class="ns-carga__pista" aria-hidden="true">
            <span class="ns-carga__barra" [style.height.%]="(d.minutos / escala()) * 100">
              @if (d.minutos) {
                <span class="ns-carga__minutos ns-tnum">{{ d.minutos }}</span>
              }
              @for (s of d.segmentos; track s.id) {
                <span
                  [class]="'ns-carga__tramo ns-carga__tramo--' + s.intensidad.toLowerCase()"
                  [class.ns-carga__tramo--planificado]="s.planificado"
                  [style.flex-grow]="s.minutos"
                ></span>
              }
            </span>
          </span>
          <span class="ns-carga__inicial" aria-hidden="true">{{ d.inicial }}</span>
        </li>
      }
    </ol>
    <div class="ns-carga__leyenda" aria-label="Leyenda" role="group">
      <ul>
        <li><span class="ns-carga__muestra ns-carga__tramo--baja" aria-hidden="true"></span>Baja</li>
        <li><span class="ns-carga__muestra ns-carga__tramo--media" aria-hidden="true"></span>Media</li>
        <li><span class="ns-carga__muestra ns-carga__tramo--alta" aria-hidden="true"></span>Alta</li>
      </ul>
      <ul>
        <li><span class="ns-carga__muestra ns-carga__muestra--hecho" aria-hidden="true"></span>Realizado</li>
        <li>
          <span class="ns-carga__muestra ns-carga__tramo--media ns-carga__tramo--planificado" aria-hidden="true"></span
          >Planificado
        </li>
      </ul>
    </div>
  `,
  styleUrl: './carga-semana.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CargaSemanaComponent {
  readonly dias = input.required<DiaCarga[]>();

  protected readonly hoy = hoyLocal();
  protected readonly escala = computed(() => Math.max(MINUTOS_ESCALA_MIN, ...this.dias().map((d) => d.minutos)));
  protected readonly totales = computed(() => {
    let realizados = 0;
    let planificados = 0;
    for (const d of this.dias())
      for (const s of d.segmentos) {
        if (s.planificado) planificados += s.minutos;
        else realizados += s.minutos;
      }
    return { realizados, planificados };
  });
  protected readonly n = formatearNumero;
}
