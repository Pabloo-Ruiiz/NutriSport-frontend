import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { ComidaPlanificadaResponse, MenuResponse, TipoComida } from '@core/models';
import { ETIQUETAS_TIPO_COMIDA, ICONOS_TIPO_COMIDA } from '@core/models/etiquetas';
import { hoyLocal } from '@core/util/fechas';
import { columnasSemana, comidasDeFranja, franjasVisibles } from '../planificador';
import { PlanificadorEditor, type DestinoComida } from '../planificador-editor';
import { CabeceraDiaComponent } from './cabecera-dia.component';
import { MealSlotComponent } from './meal-slot.component';

/**
 * Rejilla semanal del planificador (ns-week-planner, DESIGN.md §7.10), desde 768 px: 7 columnas
 * (lunes a domingo) × franjas (Desayuno, Comida, Merienda, Cena y las demás solo si hay comidas de
 * ese tipo). Es una tabla: cada celda se anuncia con su día y su franja.
 *
 * En md (768–1023 px) se desplaza en horizontal con 3,5 días visibles; la columna de franjas queda
 * fija a la izquierda.
 *
 * Con PlanificadorEditor (paso 31): cada celda del menú es una zona de CDK drag & drop
 * (cdkDropListGroup); al soltar una comida en otra celda → PUT { fecha, tipoComida }, que se ve al
 * momento y se revierte si falla. Las consumidas no se arrastran. La alternativa accesible es
 * "Mover a…" en el menú de cada comida. Las celdas vacías tienen "Añadir receta".
 */
@Component({
  selector: 'app-week-planner',
  imports: [CabeceraDiaComponent, CdkDrag, CdkDropList, CdkDropListGroup, LucideDynamicIcon, MealSlotComponent],
  template: `
    <div class="ns-wp__scroll" tabindex="0" role="region" aria-label="Menú de la semana">
      <table class="ns-wp__tabla" cdkDropListGroup>
        <caption class="ns-sr-only">
          Comidas planificadas por día y franja
        </caption>
        <colgroup>
          <col class="ns-wp__col-franja" />
          @for (c of columnas(); track c.fecha) {
            <col />
          }
        </colgroup>
        <thead>
          <tr>
            <td class="ns-wp__esquina"></td>
            @for (c of columnas(); track c.fecha) {
              <th scope="col" class="ns-wp__dia" [attr.data-fecha]="c.fecha">
                <app-cabecera-dia
                  [columna]="c"
                  [hoy]="c.fecha === hoy()"
                  seleccionable
                  [seleccionado]="c.fecha === seleccionada()"
                  (elegir)="seleccionada.set($event)"
                />
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (franja of franjas(); track franja) {
            <tr>
              <th scope="row" class="ns-wp__franja">
                <svg [lucideIcon]="iconos[franja]" [size]="16" aria-hidden="true"></svg>{{ etiquetas[franja] }}
              </th>
              @for (c of columnas(); track c.fecha) {
                <td
                  class="ns-wp__celda"
                  [class.ns-wp__celda--fuera]="!c.dia"
                  [class.ns-wp__celda--seleccionada]="c.fecha === seleccionada()"
                >
                  <div
                    class="ns-wp__zona"
                    cdkDropList
                    cdkDropListSortingDisabled
                    [cdkDropListData]="{ fecha: c.fecha, tipoComida: franja }"
                    [cdkDropListDisabled]="!c.dia || !editor"
                    (cdkDropListDropped)="soltar($event)"
                  >
                    @for (comida of comidasDeFranja(c.dia, franja); track comida.id) {
                      <app-meal-slot
                        cdkDrag
                        [cdkDragData]="comida"
                        [cdkDragDisabled]="comida.consumida || !editor"
                        [comida]="comida"
                        compacta
                      />
                    } @empty {
                      @if (c.dia && editor) {
                        <button
                          type="button"
                          class="ns-wp__anadir"
                          (click)="editor.abrirReceta({ modo: 'anadir', fecha: c.fecha, tipoComida: franja })"
                        >
                          <svg lucideIcon="plus" [size]="16" aria-hidden="true"></svg>
                          Añadir receta<span class="ns-sr-only"> el {{ c.fecha }} en {{ etiquetas[franja] }}</span>
                        </button>
                      } @else {
                        <span class="ns-sr-only">Sin comida</span>
                      }
                    }
                  </div>
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styleUrl: './week-planner.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WeekPlannerComponent {
  readonly menu = input.required<MenuResponse>();
  /** Lunes de la semana visible. */
  readonly semana = input.required<string>();
  /** Fecha de hoy; se puede fijar en pruebas. */
  readonly hoy = input(hoyLocal());
  /** Franjas del perfil; null = las de siempre. */
  readonly fijas = input<readonly TipoComida[] | null>(null);
  /** Día elegido (su columna va en verde y se resume debajo); admite [(seleccionada)]. */
  readonly seleccionada = model<string | null>(null);

  protected readonly iconos = ICONOS_TIPO_COMIDA;
  protected readonly editor = inject(PlanificadorEditor, { optional: true });
  protected readonly etiquetas = ETIQUETAS_TIPO_COMIDA;
  protected readonly comidasDeFranja = comidasDeFranja;

  protected readonly columnas = computed(() => columnasSemana(this.menu(), this.semana()));
  protected readonly franjas = computed(() =>
    franjasVisibles(
      this.columnas().map((c) => c.dia),
      this.fijas() ?? undefined,
    ),
  );

  /** Al soltar en otra celda: PUT { fecha, tipoComida } (se ve al momento y se revierte si falla). */
  protected soltar(evento: CdkDragDrop<DestinoComida, DestinoComida, ComidaPlanificadaResponse>): void {
    if (evento.previousContainer === evento.container) return;
    void this.editor?.mover(evento.item.data, evento.container.data, true);
  }
}
