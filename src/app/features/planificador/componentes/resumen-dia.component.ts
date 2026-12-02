import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';
import { formatearFecha, formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import type { ColumnaSemana } from '../planificador';
import { PlanificadorEditor } from '../planificador-editor';

interface FilaMacro {
  clave: 'p' | 'hc' | 'g';
  nombre: string;
  planificado: number;
  objetivo: number | null;
}

/**
 * Resumen del día elegido (DESIGN.md «Planificador» › «Resumen del día»): energía planificada frente
 * al objetivo (con lo que falta o sobra), cada macro frente a su objetivo, y cuántas comidas están
 * consumidas (verde) y cuántas pendientes. Con PlanificadorEditor, «Regenerar día».
 * Todas las cifras vienen del servidor (`planificado`, `objetivo.total`, `porcentajeObjetivo`).
 */
@Component({
  selector: 'app-resumen-dia',
  imports: [LucideDynamicIcon, NsButtonComponent],
  templateUrl: './resumen-dia.component.html',
  styleUrl: './resumen-dia.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResumenDiaComponent {
  readonly columna = input.required<ColumnaSemana>();
  readonly hoy = input(false, { transform: booleanAttribute });

  protected readonly editor = inject(PlanificadorEditor, { optional: true });
  protected readonly n = formatearNumero;

  protected readonly dia = computed(() => this.columna().dia);
  protected readonly titulo = computed(() => {
    const t = formatearFecha(this.columna().fecha, 'larga');
    return t.charAt(0).toLocaleUpperCase('es') + t.slice(1);
  });

  protected readonly kcal = computed(() => {
    const d = this.dia();
    const objetivo = d?.objetivo?.total.kcal ?? null;
    const planificado = d?.planificado.kcal ?? 0;
    return {
      planificado,
      objetivo,
      pct: objetivo ? Math.min(100, (planificado / objetivo) * 100) : 0,
      diferencia: objetivo !== null ? planificado - objetivo : null,
      enRango: (d?.porcentajeObjetivo ?? 0) >= 90 && (d?.porcentajeObjetivo ?? 0) <= 110,
    };
  });

  protected readonly macros = computed<FilaMacro[]>(() => {
    const d = this.dia();
    const o = d?.objetivo?.total ?? null;
    return [
      { clave: 'p', nombre: 'Proteínas', planificado: d?.planificado.proteina ?? 0, objetivo: o?.proteina ?? null },
      {
        clave: 'hc',
        nombre: 'Hidratos',
        planificado: d?.planificado.carbohidratos ?? 0,
        objetivo: o?.carbohidratos ?? null,
      },
      { clave: 'g', nombre: 'Grasas', planificado: d?.planificado.grasa ?? 0, objetivo: o?.grasa ?? null },
    ];
  });

  protected readonly comidas = computed(() => {
    const lista = this.dia()?.comidas ?? [];
    const consumidas = lista.filter((c) => c.consumida).length;
    return { total: lista.length, consumidas, pendientes: lista.length - consumidas };
  });

  protected readonly regenerable = computed(() => {
    const d = this.dia();
    return !!this.editor && !!d && (d.comidas.length === 0 || d.comidas.some((c) => !c.consumida));
  });

  protected ancho(planificado: number, objetivo: number | null): number {
    return objetivo ? Math.min(100, (planificado / objetivo) * 100) : 0;
  }

  protected regenerar(): void {
    void this.editor?.regenerarDia(this.columna().fecha, formatearFecha(this.columna().fecha, 'larga'));
  }
}
