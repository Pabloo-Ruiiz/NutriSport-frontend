import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import { formatearNumero } from '@shared/pipes/formato';
import type { KpisSemana } from '../actividad';

interface TarjetaKpi {
  clave: string;
  icono: string;
  etiqueta: string;
  valor: string;
  unidad: string;
  nota: string;
}

/**
 * KPIs de la semana (DESIGN.md §7.13): sesiones realizadas, minutos, kcal estimadas y carga
 * (duración × RPE), cada una con su icono y una explicación breve. Rejilla de 4 en ordenador y 2 × 2
 * en móvil.
 */
@Component({
  selector: 'app-kpis-semana',
  imports: [LucideDynamicIcon],
  template: `
    <ul class="ns-kpis" role="list" aria-label="Resumen de la semana">
      @for (k of tarjetas(); track k.clave) {
        <li [class]="'ns-kpi ns-kpi--' + k.clave">
          <span class="ns-kpi__cabecera">
            <span class="ns-kpi__icono" aria-hidden="true"><svg [lucideIcon]="k.icono" [size]="16"></svg></span>
            <span class="ns-kpi__etiqueta">{{ k.etiqueta }}</span>
          </span>
          <span class="ns-kpi__valor ns-tnum">
            {{ k.valor }}
            @if (k.unidad) {
              <small>{{ k.unidad }}</small>
            }
          </span>
          <span class="ns-kpi__nota">{{ k.nota }}</span>
        </li>
      }
    </ul>
  `,
  styles: `
    .ns-kpis {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: var(--ns-space-3);
      margin: 0;
      padding: 0;
      list-style: none;
      @media (max-width: 899.98px) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--ns-space-2);
      }
    }
    .ns-kpi {
      --ns-kpi: var(--ns-brand);
      --ns-kpi-bg: var(--ns-brand-bg);
      position: relative;
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-2);
      min-width: 0;
      padding: var(--ns-space-4);
      overflow: hidden;
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-xl);
      background: linear-gradient(160deg, var(--ns-kpi-bg), transparent 55%), var(--ns-surface);
      transition: border-color var(--ns-duration-fast) var(--ns-ease-out);
      &:hover {
        border-color: var(--ns-brand-border);
      }
      @media (max-width: 599.98px) {
        padding: var(--ns-space-3);
      }
    }
    .ns-kpi--minutos {
      --ns-kpi: var(--ns-data-activity);
      --ns-kpi-bg: var(--ns-data-activity-bg);
    }
    .ns-kpi--kcal {
      --ns-kpi: var(--ns-warning);
      --ns-kpi-bg: rgba(253, 176, 34, 0.1);
    }
    .ns-kpi__cabecera {
      display: flex;
      align-items: center;
      gap: var(--ns-space-2);
      min-width: 0;
    }
    .ns-kpi__icono {
      display: grid;
      flex-shrink: 0;
      place-items: center;
      width: 30px;
      height: 30px;
      border-radius: var(--ns-radius-md);
      background: var(--ns-kpi-bg);
      color: var(--ns-kpi);
    }
    .ns-kpi__etiqueta {
      overflow: hidden;
      color: var(--ns-text-secondary);
      font: 700 0.75rem/1rem var(--ns-font-body);
      letter-spacing: 0.04em;
      text-overflow: ellipsis;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .ns-kpi__valor {
      color: var(--ns-text);
      font: 800 1.75rem/2rem var(--ns-font-display);
      letter-spacing: -0.02em;
      white-space: nowrap;
      small {
        color: var(--ns-kpi);
        font: 700 0.8125rem/1 var(--ns-font-body);
        letter-spacing: 0;
      }
      @media (max-width: 599.98px) {
        font-size: 1.5rem;
      }
    }
    .ns-kpi__nota {
      color: var(--ns-text-tertiary);
      font-size: 0.75rem;
      line-height: 1rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KpisSemanaComponent {
  readonly kpis = input.required<KpisSemana>();
  /** Sesiones planificadas pendientes de la semana (para la nota de «Sesiones»). */
  readonly planificadas = input(0);

  protected readonly tarjetas = computed<TarjetaKpi[]>(() => {
    const k = this.kpis();
    const n = formatearNumero;
    const plan = this.planificadas();
    const horas = Math.floor(k.minutos / 60);
    const resto = k.minutos % 60;
    return [
      {
        clave: 'sesiones',
        icono: 'circle-check',
        etiqueta: 'Sesiones',
        valor: n(k.sesiones),
        unidad: '',
        nota: plan ? `Realizadas · ${plan} más planificada${plan === 1 ? '' : 's'}` : 'Realizadas esta semana',
      },
      {
        clave: 'minutos',
        icono: 'timer',
        etiqueta: 'Minutos',
        valor: n(k.minutos),
        unidad: 'min',
        nota: horas ? `${horas} h ${resto} min en movimiento` : 'Tiempo en movimiento',
      },
      {
        clave: 'kcal',
        icono: 'flame',
        etiqueta: 'Gasto estimado',
        valor: n(k.kcal),
        unidad: 'kcal',
        nota: 'Según deporte, duración y tu peso',
      },
      {
        clave: 'carga',
        icono: 'gauge',
        etiqueta: 'Carga',
        valor: n(k.carga),
        unidad: 'UA',
        nota: `Duración × RPE${k.sinRpe ? ' · ' + k.sinRpe + ' sin RPE' : ''}`,
      },
    ];
  });
}
