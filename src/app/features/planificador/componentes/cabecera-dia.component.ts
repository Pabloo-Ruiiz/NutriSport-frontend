import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { LucideDynamicIcon } from '@lucide/angular';
import { formatearFecha } from '@shared/pipes/formato';
import { GramosPipe } from '@shared/pipes/gramos.pipe';
import { NumeroPipe } from '@shared/pipes/numero.pipe';
import { diaSemanaCorto, type ColumnaSemana } from '../planificador';
import { PlanificadorEditor } from '../planificador-editor';

/**
 * Cabecera de un día del planificador (DESIGN.md «Planificador»): día y número, «Hoy», el icono de
 * entreno, kcal planificadas frente al objetivo con su barra (verde dentro del ±10 %, ámbar si se
 * pasa) y el % con los hidratos. Todas las cifras vienen del servidor.
 *
 * - `seleccionable`: la cabecera es un botón que elige el día (`elegir`); el elegido va en verde.
 * - Con PlanificadorEditor y un día del menú con comidas por elegir, «Regenerar día» (icono).
 */
@Component({
  selector: 'app-cabecera-dia',
  imports: [GramosPipe, LucideDynamicIcon, NgTemplateOutlet, NumeroPipe],
  template: `
    @let d = dia();
    <ng-template #contenido>
      <span class="ns-cdia__fila">
        <span class="ns-cdia__dia">
          <span class="ns-cdia__semana" aria-hidden="true">{{ diaSemana() }}</span>
          <strong class="ns-cdia__numero" aria-hidden="true">{{ numero() }}</strong>
          <span class="ns-sr-only">{{ fechaLarga() }}</span>
        </span>
        @if (hoy()) {
          <span class="ns-cdia__hoy">Hoy</span>
        }
        @if (d?.diaEntreno) {
          <span class="ns-cdia__entreno">
            <svg lucideIcon="activity" [size]="14" aria-hidden="true"></svg>
            <span class="ns-sr-only">Día de entreno</span>
          </span>
        }
      </span>

      @if (d) {
        <span class="ns-cdia__kcal ns-tnum">
          <strong>{{ d.planificado.kcal | numero }}</strong>
          @if (d.objetivo) {
            <span class="ns-cdia__objetivo"> / {{ d.objetivo.total.kcal | numero }} kcal</span>
          } @else {
            <span class="ns-cdia__objetivo"> kcal</span>
          }
        </span>
        @if (d.objetivo) {
          <span class="ns-cdia__barra" [class.ns-cdia__barra--exceso]="exceso()" aria-hidden="true">
            <span [style.width.%]="anchoBarra()"></span>
          </span>
        }
        <span class="ns-cdia__pie ns-tnum">
          @if (d.objetivo) {
            {{ d.porcentajeObjetivo | numero }} % ·
          }
          <abbr title="Hidratos de carbono">HC</abbr> {{ d.planificado.carbohidratos | gramos }}
        </span>
      } @else {
        <span class="ns-cdia__vacio">Fuera del menú</span>
      }
    </ng-template>

    @if (seleccionable()) {
      <button
        type="button"
        class="ns-cdia__elegir"
        [attr.aria-pressed]="seleccionado()"
        [attr.aria-label]="'Ver el resumen del ' + fechaLarga()"
        (click)="elegir.emit(columna().fecha)"
      >
        <ng-container *ngTemplateOutlet="contenido" />
      </button>
    } @else {
      <div class="ns-cdia__elegir ns-cdia__elegir--estatico">
        <ng-container *ngTemplateOutlet="contenido" />
      </div>
    }

    @if (regenerable()) {
      <button
        type="button"
        class="ns-cdia__regenerar"
        [attr.aria-label]="'Regenerar el ' + fechaLarga()"
        [attr.title]="'Regenerar el ' + fechaLarga()"
        [disabled]="editor!.ocupado()"
        (click)="editor!.regenerarDia(columna().fecha, fechaLarga())"
      >
        <svg lucideIcon="refresh-cw" [size]="14" aria-hidden="true"></svg>
      </button>
    }
  `,
  styleUrl: './cabecera-dia.component.scss',
  host: {
    class: 'ns-cdia',
    '[class.ns-cdia--entreno]': 'dia()?.diaEntreno',
    '[class.ns-cdia--hoy]': 'hoy()',
    '[class.ns-cdia--seleccionado]': 'seleccionado()',
    '[class.ns-cdia--fuera]': '!dia()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CabeceraDiaComponent {
  readonly columna = input.required<ColumnaSemana>();
  readonly hoy = input(false, { transform: booleanAttribute });
  readonly seleccionable = input(false, { transform: booleanAttribute });
  readonly seleccionado = input(false, { transform: booleanAttribute });
  readonly elegir = output<string>();

  protected readonly editor = inject(PlanificadorEditor, { optional: true });

  protected readonly dia = computed(() => this.columna().dia);
  protected readonly diaSemana = computed(() => diaSemanaCorto(this.columna().fecha));
  protected readonly numero = computed(() => Number(this.columna().fecha.slice(8, 10)));
  protected readonly fechaLarga = computed(() => formatearFecha(this.columna().fecha, 'larga'));
  /** Hay algo que regenerar: un día del menú vacío o con alguna comida sin consumir. */
  protected readonly regenerable = computed(() => {
    const d = this.dia();
    return !!this.editor && !!d && (d.comidas.length === 0 || d.comidas.some((c) => !c.consumida));
  });
  protected readonly anchoBarra = computed(() => {
    const d = this.dia();
    if (!d?.objetivo?.total.kcal) return 0;
    return Math.min(100, (d.planificado.kcal / d.objetivo.total.kcal) * 100);
  });
  /** Más de un 10 % por encima del objetivo. */
  protected readonly exceso = computed(() => (this.dia()?.porcentajeObjetivo ?? 0) > 110);
}
