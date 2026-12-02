import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { EntrenamientoResponse, EstadoEntrenamiento, Intensidad } from '@core/models';
import { ETIQUETAS_ESTADO_ENTRENAMIENTO, ETIQUETAS_INTENSIDAD } from '@core/models/etiquetas';
import { ICONOS_DEPORTE } from '@core/util/deportes';
import { formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { formatearFechaHora, haLlegado } from '../actividad';

const ICONOS_ESTADO: Record<EstadoEntrenamiento, string> = {
  PLANIFICADO: 'calendar',
  REALIZADO: 'circle-check',
  OMITIDO: 'x',
};

/** Barras de intensidad: 1, 2 o 3 llenas (forma además de texto). */
const NIVELES: Record<Intensidad, number> = { BAJA: 1, MEDIA: 2, ALTA: 3 };

/** Icono del deporte según su código (el catálogo de actividades está en el backend). */
const ICONOS_POR_PATRON: readonly [RegExp, string][] = [
  [/SENDER|ESCALADA|ESQUI/, 'mountain'],
  [/RUN|TRAIL|CARRERA|CAMIN|ANDAR|TRIATLON/, 'footprints'],
  [/CICL|BICI|SPINNING/, 'bike'],
  [/NATACION|NADAR/, 'waves-ladder'],
  [/FUERZA|PESAS|CROSSFIT|CIRCUITO|FITNESS|REMO|ELIPTICA/, 'dumbbell'],
  [/FUTBOL|BALONCESTO|TENIS|PADEL|VOLEI/, 'volleyball'],
  [/YOGA|PILATES|ESTIRA/, 'person-standing'],
];

/** Icono del deporte: el de su tarjeta si es uno de los principales; si no, por su código. */
export function iconoDeporte(codigo: string): string {
  return ICONOS_DEPORTE[codigo] ?? ICONOS_POR_PATRON.find(([re]) => re.test(codigo))?.[1] ?? 'activity';
}

/**
 * Un entrenamiento en Actividad (DESIGN.md §7.13): tarjeta con el deporte, fecha y hora, estado
 * (planificado con borde discontinuo, realizado con acento verde, omitido atenuado), duración,
 * intensidad y kcal estimadas. «Marcar como realizado» solo en los planificados cuya hora ya ha
 * llegado; «Omitir», editar y eliminar, siempre a mano en el pie.
 */
@Component({
  selector: 'app-entrenamiento-item',
  imports: [LucideDynamicIcon, NsButtonComponent],
  template: `
    <article class="ns-ent" [class]="'ns-ent--' + e().estado.toLowerCase()">
      <header class="ns-ent__cabecera">
        <span class="ns-ent__icono" aria-hidden="true"><svg [lucideIcon]="icono()" [size]="22"></svg></span>
        <div class="ns-ent__titulos">
          <h4 class="ns-ent__tipo">{{ e().tipoActividadNombre }}</h4>
          <p class="ns-ent__fecha">{{ fecha() }}</p>
        </div>
        <span class="ns-ent__estado">
          <svg [lucideIcon]="iconoEstado()" [size]="14" aria-hidden="true"></svg>
          {{ estado() }}
        </span>
      </header>

      <dl class="ns-ent__datos ns-tnum">
        <div>
          <dt>Duración</dt>
          <dd>{{ n(e().duracionMin) }} <small>min</small></dd>
        </div>
        <div>
          <dt>Intensidad</dt>
          <dd class="ns-ent__intensidad">
            <span class="ns-ent__niveles" aria-hidden="true">
              @for (i of [1, 2, 3]; track i) {
                <span class="ns-ent__nivel" [class.ns-ent__nivel--lleno]="i <= nivel()"></span>
              }
            </span>
            {{ intensidad() }}
          </dd>
        </div>
        <div>
          <dt>Gasto</dt>
          <dd>{{ n(e().kcalEstimadas) }} <small>kcal</small></dd>
        </div>
      </dl>

      <!-- Siempre presente (con «—» si falta) para que todas las tarjetas midan lo mismo -->
      <p class="ns-ent__extra ns-tnum">
        <span title="Esfuerzo percibido, de 1 a 10" [class.ns-ent__extra--vacio]="e().rpe === null">
          <svg lucideIcon="gauge" [size]="13" aria-hidden="true"></svg>
          RPE {{ e().rpe !== null ? e().rpe + '/10' : '—' }}
        </span>
        <span [class.ns-ent__extra--vacio]="e().distanciaKm === null">
          <svg lucideIcon="route" [size]="13" aria-hidden="true"></svg>
          {{ e().distanciaKm !== null ? n(e().distanciaKm, 2) + ' km' : 'Sin distancia' }}
        </span>
      </p>

      <footer class="ns-ent__pie">
        @if (puedeRealizar()) {
          <button nsButton type="button" size="sm" icon="check" (click)="realizar.emit(e())">
            Marcar como realizado
          </button>
        }
        @if (e().estado === 'PLANIFICADO') {
          <button nsButton type="button" size="sm" variant="ghost" (click)="omitir.emit(e())">Omitir</button>
        }
        <span class="ns-ent__hueco"></span>
        <button
          type="button"
          class="ns-ent__icono-boton"
          [attr.aria-label]="'Editar ' + e().tipoActividadNombre + ', ' + fecha()"
          title="Editar"
          (click)="editar.emit(e())"
        >
          <svg lucideIcon="pencil" [size]="16" aria-hidden="true"></svg>
        </button>
        <button
          type="button"
          class="ns-ent__icono-boton ns-ent__icono-boton--peligro"
          [attr.aria-label]="'Eliminar ' + e().tipoActividadNombre + ', ' + fecha()"
          title="Eliminar"
          (click)="eliminar.emit(e())"
        >
          <svg lucideIcon="trash" [size]="16" aria-hidden="true"></svg>
        </button>
      </footer>
    </article>
  `,
  styleUrl: './entrenamiento-item.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntrenamientoItemComponent {
  readonly entrenamiento = input.required<EntrenamientoResponse>();

  readonly realizar = output<EntrenamientoResponse>();
  readonly omitir = output<EntrenamientoResponse>();
  readonly editar = output<EntrenamientoResponse>();
  readonly eliminar = output<EntrenamientoResponse>();

  protected readonly e = this.entrenamiento;
  protected readonly fecha = computed(() => formatearFechaHora(this.e().fechaHora));
  protected readonly estado = computed(() => ETIQUETAS_ESTADO_ENTRENAMIENTO[this.e().estado]);
  protected readonly iconoEstado = computed(() => ICONOS_ESTADO[this.e().estado]);
  protected readonly icono = computed(() => iconoDeporte(this.e().tipoActividadCodigo));
  protected readonly intensidad = computed(() => ETIQUETAS_INTENSIDAD[this.e().intensidad]);
  protected readonly nivel = computed(() => NIVELES[this.e().intensidad]);
  protected readonly puedeRealizar = computed(() => this.e().estado === 'PLANIFICADO' && haLlegado(this.e()));

  protected readonly n = formatearNumero;
}
