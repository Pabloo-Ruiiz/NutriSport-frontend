import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { DiaMenuResponse, MenuResponse, TipoComida } from '@core/models';
import { ETIQUETAS_TIPO_COMIDA, ICONOS_TIPO_COMIDA } from '@core/models/etiquetas';
import { formatearNumero } from '@shared/pipes/formato';
import { hoyLocal } from '@core/util/fechas';
import { NsDateStripComponent } from '@shared/ui/nav/date-strip.component';
import { comidasDeFranja, franjasVisibles, type ColumnaSemana } from '../planificador';
import { PlanificadorEditor } from '../planificador-editor';
import { ResumenDiaComponent } from './resumen-dia.component';
import { MealSlotComponent } from './meal-slot.component';

/**
 * Planificador por día (DESIGN.md §7.10, < 768 px): ns-date-strip de la semana y la lista vertical
 * de las comidas del día elegido, por franjas. Los días con comidas planificadas llevan un punto.
 *
 * Al elegir un día de otra semana en la tira, `fecha` cambia y quien lo usa cambia de semana.
 */
@Component({
  selector: 'app-dia-planificador',
  imports: [LucideDynamicIcon, MealSlotComponent, NsDateStripComponent, ResumenDiaComponent],
  template: `
    <ns-date-strip
      [(selected)]="fecha"
      [markedDates]="diasConComidas()"
      [hoy]="hoy()"
      modo="semana"
      etiqueta="Elegir día del menú"
    />

    <app-resumen-dia [columna]="columna()" [hoy]="fecha() === hoy()" />

    @if (columna().dia; as dia) {
      @for (franja of franjas(); track franja) {
        <section class="ns-dp__franja" [attr.aria-labelledby]="'ns-dp-' + franja">
          <h3 class="ns-dp__cabecera" [id]="'ns-dp-' + franja">
            <span class="ns-dp__icono" aria-hidden="true"><svg [lucideIcon]="iconos[franja]" [size]="16"></svg></span>
            <span class="ns-dp__titulo">{{ etiquetas[franja] }}</span>
            @if (kcalFranja(dia, franja); as k) {
              <span class="ns-dp__kcal ns-tnum">{{ k }} kcal</span>
            }
          </h3>
          @for (comida of comidasDeFranja(dia, franja); track comida.id) {
            <app-meal-slot [comida]="comida" />
          } @empty {
            @if (editor) {
              <button
                type="button"
                class="ns-dp__anadir"
                (click)="editor.abrirReceta({ modo: 'anadir', fecha: dia.fecha, tipoComida: franja })"
              >
                <svg lucideIcon="plus" [size]="16" aria-hidden="true"></svg>
                Añadir receta<span class="ns-sr-only"> a {{ etiquetas[franja].toLowerCase() }}</span>
              </button>
            } @else {
              <p class="ns-dp__vacio">Sin comida planificada</p>
            }
          }
        </section>
      }
    } @else {
      <p class="ns-dp__fuera">
        <svg lucideIcon="calendar" [size]="18" aria-hidden="true"></svg>
        Este menú no incluye este día.
      </p>
    }
  `,
  styleUrl: './dia-planificador.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiaPlanificadorComponent {
  readonly menu = input.required<MenuResponse>();
  /** Día elegido "AAAA-MM-DD"; admite [(fecha)]. */
  readonly fecha = model.required<string>();
  /** Fecha de hoy; se puede fijar en pruebas. */
  readonly hoy = input(hoyLocal());
  /** Franjas del perfil; null = las de siempre. */
  readonly fijas = input<readonly TipoComida[] | null>(null);

  protected readonly editor = inject(PlanificadorEditor, { optional: true });
  protected readonly etiquetas = ETIQUETAS_TIPO_COMIDA;
  protected readonly iconos = ICONOS_TIPO_COMIDA;
  protected readonly comidasDeFranja = comidasDeFranja;

  protected readonly columna = computed<ColumnaSemana>(() => {
    const fecha = this.fecha();
    return { fecha, dia: this.menu().dias.find((d) => d.fecha === fecha) ?? null };
  });
  protected readonly franjas = computed(() => franjasVisibles([this.columna().dia], this.fijas() ?? undefined));
  /** "520" kcal de la franja (null si no tiene comidas). */
  protected kcalFranja(dia: DiaMenuResponse, franja: TipoComida): string | null {
    const comidas = comidasDeFranja(dia, franja);
    return comidas.length ? formatearNumero(comidas.reduce((t, c) => t + c.nutrientes.kcal, 0)) : null;
  }

  protected readonly diasConComidas = computed(() =>
    this.menu()
      .dias.filter((d) => d.comidas.length > 0)
      .map((d) => d.fecha),
  );
}
