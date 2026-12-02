import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import { formatearNumero } from '@shared/pipes/formato';
import { NsMetricComponent } from '@shared/ui/data/metric.component';
import type { KpisPeriodo } from '../estadisticas';

/** Barra de progreso de un KPI: % (0-100) y si está en buen rango (verde) o no (ámbar). */
interface Progreso {
  pct: number;
  ok: boolean;
}

/**
 * KPIs del periodo (DESIGN.md «Estadísticas»): energía media, proteína media, días en objetivo y
 * peso. Cada tarjeta lleva su icono y color, el valor con su variación frente al periodo anterior
 * (con "Comparar"), una barra de progreso hacia el objetivo (verde dentro de rango, ámbar fuera) y
 * una nota. La variación del peso va en tono neutro. 4 columnas en ordenador y 2 × 2 en tablet y
 * móvil (sin scroll horizontal).
 */
@Component({
  selector: 'app-kpis-periodo',
  imports: [LucideDynamicIcon, NsMetricComponent],
  template: `
    <ul class="ns-kpis" role="list" aria-label="Resumen del periodo">
      <li class="ns-kpi ns-kpi--kcal">
        <span class="ns-kpi__icono" aria-hidden="true"><svg lucideIcon="flame" [size]="18"></svg></span>
        <ns-metric
          label="Energía media"
          [value]="kpis().kcal"
          unit="kcal/día"
          [delta]="kpis().deltaKcalPct"
          unidadDelta="%"
          [contextoDelta]="contexto()"
        />
        @if (progresoKcal(); as p) {
          <span class="ns-kpi__barra" [class.ns-kpi__barra--fuera]="!p.ok" aria-hidden="true">
            <span [style.width.%]="p.pct"></span>
          </span>
          <p class="ns-kpi__nota">{{ kpis().kcalPctObjetivo }} % del objetivo medio</p>
        } @else {
          <p class="ns-kpi__nota">Sin objetivo de energía en el periodo</p>
        }
      </li>

      <li class="ns-kpi ns-kpi--proteina">
        <span class="ns-kpi__icono" aria-hidden="true"><svg lucideIcon="beef" [size]="18"></svg></span>
        <ns-metric
          label="Proteína media"
          [value]="kpis().proteina"
          unit="g/día"
          [delta]="kpis().deltaProteinaPct"
          unidadDelta="%"
          [contextoDelta]="contexto()"
        />
        @if (progresoProteina(); as p) {
          <span class="ns-kpi__barra" [class.ns-kpi__barra--fuera]="!p.ok" aria-hidden="true">
            <span [style.width.%]="p.pct"></span>
          </span>
        }
        <p class="ns-kpi__nota">{{ notaProteina() }}</p>
      </li>

      <li class="ns-kpi ns-kpi--adherencia">
        <span class="ns-kpi__icono" aria-hidden="true"><svg lucideIcon="goal" [size]="18"></svg></span>
        <ns-metric
          label="Días en objetivo"
          [value]="kpis().adherencia"
          unit="%"
          [delta]="kpis().deltaAdherenciaPts"
          unidadDelta="pts"
          [contextoDelta]="contexto()"
        />
        <span class="ns-kpi__barra" [class.ns-kpi__barra--fuera]="kpis().adherencia < 50" aria-hidden="true">
          <span [style.width.%]="limitar(kpis().adherencia)"></span>
        </span>
        <p class="ns-kpi__nota">
          {{ kpis().diasEnObjetivo }} de {{ kpis().diasConRegistro }} días con registro · margen ±10 %
        </p>
      </li>

      <li class="ns-kpi ns-kpi--peso">
        <span class="ns-kpi__icono" aria-hidden="true"><svg lucideIcon="scale" [size]="18"></svg></span>
        <ns-metric
          label="Peso actual"
          [value]="kpis().pesoActual"
          unit="kg"
          [decimales]="1"
          [delta]="kpis().variacionPeso ?? undefined"
          contextoDelta="en el periodo"
          neutro
        />
        <p class="ns-kpi__nota">
          {{ kpis().pesoActual === null ? 'Sin pesajes en el periodo' : 'Último pesaje del periodo' }}
        </p>
      </li>
    </ul>
  `,
  styles: `
    @use 'abstracts/breakpoints' as bp;

    .ns-kpis {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: var(--ns-space-4);
      margin: 0;
      padding: 0;
      list-style: none;
      @include bp.down(lg) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--ns-space-3);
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
      padding: var(--ns-space-4) var(--ns-space-4) var(--ns-space-4) var(--ns-space-5);
      overflow: hidden;
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-xl);
      background:
        radial-gradient(120% 80% at 100% 0%, var(--ns-kpi-bg), transparent 60%),
        linear-gradient(180deg, rgba(50, 213, 131, 0.06), rgba(50, 213, 131, 0.02)), rgba(10, 36, 24, 0.55);
      transition: border-color var(--ns-duration-fast) var(--ns-ease-out);
      // Franja del color del dato a la izquierda.
      &::before {
        content: '';
        position: absolute;
        inset: 14px auto 14px 0;
        width: 3px;
        border-radius: 0 3px 3px 0;
        background: var(--ns-kpi);
      }
      &:hover {
        border-color: var(--ns-brand-border);
      }
      @include bp.down(md) {
        padding: var(--ns-space-3) var(--ns-space-3) var(--ns-space-3) var(--ns-space-4);
      }
    }
    .ns-kpi--proteina {
      --ns-kpi: var(--ns-data-protein);
      --ns-kpi-bg: rgba(132, 173, 255, 0.12);
    }
    .ns-kpi--peso {
      --ns-kpi: var(--ns-text-secondary);
      --ns-kpi-bg: rgba(255, 255, 255, 0.05);
    }
    .ns-kpi__icono {
      position: absolute;
      top: var(--ns-space-3);
      right: var(--ns-space-3);
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border: 1px solid color-mix(in srgb, var(--ns-kpi) 35%, transparent);
      border-radius: var(--ns-radius-lg);
      background: color-mix(in srgb, var(--ns-kpi) 14%, transparent);
      color: var(--ns-kpi);
      @include bp.down(md) {
        width: 30px;
        height: 30px;
      }
    }
    ns-metric {
      padding-right: 40px;
    }
    .ns-kpi__barra {
      display: block;
      height: 6px;
      margin-top: auto;
      overflow: hidden;
      border-radius: var(--ns-radius-full);
      background: rgba(255, 255, 255, 0.07);
      > span {
        display: block;
        height: 100%;
        border-radius: inherit;
        background: linear-gradient(90deg, var(--ns-brand-strong), var(--ns-kpi));
        transition: width var(--ns-duration-slow) var(--ns-ease-out);
      }
    }
    .ns-kpi__barra--fuera > span {
      background: var(--ns-warning);
    }
    .ns-kpi__nota {
      margin: 0;
      color: var(--ns-text-tertiary);
      font-size: 0.75rem;
      line-height: 1rem;
    }
    // Sin barra (peso, o sin objetivo), la nota baja al fondo para alinear las cuatro tarjetas.
    ns-metric + .ns-kpi__nota {
      margin-top: auto;
    }
    @media (prefers-reduced-motion: reduce) {
      .ns-kpi__barra > span {
        transition: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KpisPeriodoComponent {
  readonly kpis = input.required<KpisPeriodo>();
  /** Con qué se compara ("frente a la semana anterior"); solo se ve si hay variación. */
  readonly contexto = input<string>();

  protected readonly limitar = (v: number) => Math.max(0, Math.min(100, v));

  /** Energía: % del objetivo; en rango entre el 90 y el 110 %. */
  protected readonly progresoKcal = computed<Progreso | null>(() => {
    const pct = this.kpis().kcalPctObjetivo;
    if (pct === null) return null;
    return { pct: this.limitar(pct), ok: pct >= 90 && pct <= 110 };
  });

  /** Proteína: consumida sobre el objetivo; en rango desde el 90 %. */
  protected readonly progresoProteina = computed<Progreso | null>(() => {
    const k = this.kpis();
    if (!k.proteinaObjetivo) return null;
    const pct = Math.round((k.proteina / k.proteinaObjetivo) * 100);
    return { pct: this.limitar(pct), ok: pct >= 90 };
  });

  protected notaProteina(): string {
    const k = this.kpis();
    const partes: string[] = [];
    if (k.proteinaGKg !== null) partes.push(`${formatearNumero(k.proteinaGKg, 1)} g/kg`);
    if (k.proteinaObjetivo !== null) partes.push(`objetivo ${formatearNumero(k.proteinaObjetivo)} g`);
    return partes.join(' · ') || 'Sin objetivo de proteína';
  }
}
