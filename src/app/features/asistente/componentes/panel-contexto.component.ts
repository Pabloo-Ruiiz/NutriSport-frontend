import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { LucideDynamicIcon } from '@lucide/angular';

import type { EntrenamientoResponse, Nutrientes } from '@core/models';
import { PerfilService } from '@core/services/perfil.service';
import { SeguimientoService } from '@core/services/seguimiento.service';
import { ICONOS_DEPORTE } from '@core/util/deportes';
import { hoyLocal } from '@core/util/fechas';
import { formatearFecha, formatearNumero } from '@shared/pipes/formato';
import type { NsColorDato } from '@shared/ui/data/colores';
import { NsProgressBarComponent } from '@shared/ui/data/progress-bar.component';
import { NsBadgeComponent } from '@shared/ui/feedback/badge.component';
import { NsSkeletonComponent } from '@shared/ui/feedback/skeleton.component';
import { restriccionesActivas } from '../asistente';

const MACROS: { clave: keyof Nutrientes; nombre: string; color: NsColorDato }[] = [
  { clave: 'proteina', nombre: 'Proteínas', color: 'protein' },
  { clave: 'carbohidratos', nombre: 'Hidratos', color: 'carbs' },
  { clave: 'grasa', nombre: 'Grasas', color: 'fat' },
];

const ESTADOS_ENTRENO: Record<EntrenamientoResponse['estado'], string> = {
  PLANIFICADO: 'Planificado',
  REALIZADO: 'Realizado',
  OMITIDO: 'Omitido',
};

/** Longitud de la circunferencia del anillo de energía (r = 42). */
const CIRCUNFERENCIA = 2 * Math.PI * 42;

/**
 * Contexto de hoy (DESIGN.md «Asistente IA», columna de 320 px desde xl; en pantallas menores, en
 * un drawer que se abre con el botón «Contexto»): lo mismo que consulta el asistente, con datos
 * reales del usuario. Energía en un anillo (consumido frente al objetivo, lo que queda o el exceso),
 * los tres macros en tarjetas iguales con su color de dato, los entrenamientos del día y las
 * restricciones activas. Datos: GET /seguimiento/resumen y GET /perfil/preferencias.
 */
@Component({
  selector: 'app-panel-contexto',
  imports: [LucideDynamicIcon, NsBadgeComponent, NsProgressBarComponent, NsSkeletonComponent],
  template: `
    <header class="ns-ctx__cabecera">
      <span class="ns-ctx__cabecera-icono" aria-hidden="true"><svg lucideIcon="chart-column" [size]="18"></svg></span>
      <div class="ns-ctx__cabecera-textos">
        <h2 class="ns-ctx__titulo">Contexto de hoy</h2>
        <p class="ns-ctx__subtitulo">Lo que consulta el asistente</p>
      </div>
      <span class="ns-ctx__fecha">{{ fecha }}</span>
    </header>

    @if (resumen.isLoading()) {
      <div class="ns-ctx__cargando" aria-busy="true" aria-label="Cargando el resumen de hoy">
        <ns-skeleton shape="rect" height="132px" />
        <ns-skeleton shape="rect" height="104px" />
        <ns-skeleton shape="rect" height="72px" />
      </div>
    } @else if (resumen.hasValue()) {
      @let r = resumen.value();
      @let objetivo = redondear(r.objetivo.kcal);
      @let consumido = redondear(r.consumido.kcal);

      <!-- Energía -->
      <section class="ns-ctx__tarjeta ns-ctx__energia" aria-labelledby="ns-ctx-energia">
        <div class="ns-ctx__anillo">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle class="ns-ctx__anillo-pista" cx="50" cy="50" r="42" />
            <circle
              class="ns-ctx__anillo-valor"
              [class.ns-ctx__anillo-valor--exceso]="!!r.excesoKcal"
              cx="50"
              cy="50"
              r="42"
              [attr.stroke-dasharray]="circunferencia"
              [attr.stroke-dashoffset]="circunferencia * (1 - fraccion(consumido, objetivo))"
            />
          </svg>
          <span class="ns-ctx__anillo-centro">
            <strong class="ns-tnum">{{ porcentaje(consumido, objetivo) }}%</strong>
            <span>del objetivo</span>
          </span>
        </div>
        <div class="ns-ctx__energia-datos">
          <h3 class="ns-ctx__etiqueta" id="ns-ctx-energia">
            <svg lucideIcon="flame" [size]="14" aria-hidden="true"></svg>Energía
          </h3>
          <p class="ns-ctx__energia-valor ns-tnum">
            {{ n(consumido) }}<span> / {{ n(objetivo) }} kcal</span>
          </p>
          @if (r.excesoKcal) {
            <p class="ns-ctx__energia-resto ns-ctx__energia-resto--exceso ns-tnum">
              +{{ n(redondear(r.excesoKcal)) }} kcal sobre el objetivo
            </p>
          } @else {
            <p class="ns-ctx__energia-resto ns-tnum">Quedan {{ n(redondear(r.restante.kcal)) }} kcal</p>
          }
          @if (r.kcalEntreno > 0) {
            <p class="ns-ctx__energia-nota ns-tnum">
              <svg lucideIcon="zap" [size]="12" aria-hidden="true"></svg>
              Incluye +{{ n(redondear(r.kcalEntreno)) }} kcal por entreno
            </p>
          }
        </div>
      </section>

      <!-- Macronutrientes -->
      <section class="ns-ctx__bloque" aria-labelledby="ns-ctx-macros">
        <h3 class="ns-ctx__etiqueta" id="ns-ctx-macros">
          <svg lucideIcon="salad" [size]="14" aria-hidden="true"></svg>Macronutrientes
        </h3>
        <ul class="ns-ctx__macros" role="list">
          @for (m of macros; track m.clave) {
            <li class="ns-ctx__macro" [attr.data-color]="m.color">
              <span class="ns-ctx__macro-nombre">
                <span class="ns-ctx__macro-punto" aria-hidden="true"></span>{{ m.nombre }}
              </span>
              <span class="ns-ctx__macro-valor ns-tnum">
                {{ n(redondear(r.consumido[m.clave])) }}<small>/{{ n(redondear(r.objetivo[m.clave])) }} g</small>
              </span>
              <ns-progress-bar
                [value]="redondear(r.consumido[m.clave])"
                [max]="redondear(r.objetivo[m.clave]) || 1"
                [color]="m.color"
                [alto]="6"
                unidad="g"
                [etiqueta]="m.nombre + ' de hoy'"
              />
            </li>
          }
        </ul>
        <p class="ns-ctx__comidas ns-tnum">
          <svg lucideIcon="utensils" [size]="14" aria-hidden="true"></svg>
          {{ r.comidas.length }} {{ r.comidas.length === 1 ? 'comida registrada' : 'comidas registradas' }} hoy
        </p>
      </section>

      <!-- Entrenamientos -->
      <section class="ns-ctx__bloque" aria-labelledby="ns-ctx-entreno">
        <h3 class="ns-ctx__etiqueta" id="ns-ctx-entreno">
          <svg lucideIcon="dumbbell" [size]="14" aria-hidden="true"></svg>Entrenamiento
          @if (r.entrenamientos.length) {
            <span class="ns-ctx__contador ns-tnum">{{ r.entrenamientos.length }}</span>
          }
        </h3>
        @if (r.entrenamientos.length) {
          <ul class="ns-ctx__entrenos" role="list">
            @for (e of r.entrenamientos; track e.id) {
              <li class="ns-ctx__entreno" [class.ns-ctx__entreno--omitido]="e.estado === 'OMITIDO'">
                <span class="ns-ctx__entreno-icono" aria-hidden="true">
                  <svg [lucideIcon]="icono(e)" [size]="18"></svg>
                </span>
                <span class="ns-ctx__entreno-textos">
                  <strong>{{ e.tipoActividadNombre }}</strong>
                  <span class="ns-tnum"
                    >{{ hora(e.fechaHora) }} · {{ e.duracionMin }} min · ~{{ n(e.kcalEstimadas) }} kcal</span
                  >
                </span>
                <span class="ns-ctx__entreno-estado" [attr.data-estado]="e.estado">{{ estado(e) }}</span>
              </li>
            }
          </ul>
        } @else {
          <p class="ns-ctx__vacio">
            <svg lucideIcon="moon" [size]="16" aria-hidden="true"></svg>
            Día de descanso.
          </p>
        }
      </section>
    } @else {
      <p class="ns-ctx__vacio ns-ctx__vacio--error">
        <svg lucideIcon="cloud-off" [size]="16" aria-hidden="true"></svg>
        No hemos podido cargar el resumen de hoy.
      </p>
    }

    <!-- Restricciones -->
    <section class="ns-ctx__bloque" aria-labelledby="ns-ctx-restricciones">
      <h3 class="ns-ctx__etiqueta" id="ns-ctx-restricciones">
        <svg lucideIcon="shield-check" [size]="14" aria-hidden="true"></svg>Restricciones activas
      </h3>
      @if (preferencias.isLoading()) {
        <ns-skeleton shape="rect" height="28px" />
      } @else if (restricciones().length) {
        <ul class="ns-ctx__restricciones" role="list">
          @for (t of restricciones(); track t) {
            <li>
              <ns-badge icon="shield-check">{{ t }}</ns-badge>
            </li>
          }
        </ul>
      } @else {
        <p class="ns-ctx__vacio">
          <svg lucideIcon="circle-check" [size]="16" aria-hidden="true"></svg>
          Sin alergias, intolerancias ni dietas.
        </p>
      }
    </section>

    <p class="ns-ctx__aviso">
      <svg lucideIcon="lock" [size]="16" aria-hidden="true"></svg>
      El asistente solo consulta tus datos para responder. Cualquier cambio en tu plan o tus registros lo haces tú.
    </p>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-4);
    }
    p,
    h2,
    h3 {
      margin: 0;
    }

    /* ---------- Cabecera ---------- */
    .ns-ctx__cabecera {
      display: flex;
      gap: var(--ns-space-3);
      align-items: center;
      padding-bottom: var(--ns-space-4);
      border-bottom: 1px solid var(--ns-border-tinted);
    }
    .ns-ctx__cabecera-icono {
      display: grid;
      flex: none;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: var(--ns-radius-lg);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
    .ns-ctx__cabecera-textos {
      flex: 1;
      min-width: 0;
    }
    .ns-ctx__titulo {
      color: var(--ns-text);
      font: 700 1rem/1.375rem var(--ns-font-display);
    }
    .ns-ctx__subtitulo {
      color: var(--ns-text-tertiary);
      font: 500 0.75rem/1rem var(--ns-font-body);
    }
    .ns-ctx__fecha {
      flex: none;
      padding: 4px 10px;
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-full);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
      font: 600 0.75rem/1rem var(--ns-font-body);
    }
    .ns-ctx__cargando {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-3);
    }

    /* ---------- Bloques ---------- */
    .ns-ctx__tarjeta,
    .ns-ctx__bloque {
      padding: var(--ns-space-4);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      background: var(--ns-surface-tile);
    }
    .ns-ctx__bloque {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-3);
    }
    .ns-ctx__etiqueta {
      display: flex;
      gap: 6px;
      align-items: center;
      color: var(--ns-text-tertiary);
      font: 700 0.6875rem/1rem var(--ns-font-body);
      letter-spacing: 0.08em;
      text-transform: uppercase;
      svg {
        flex: none;
        color: var(--ns-brand);
      }
    }
    .ns-ctx__contador {
      margin-left: auto;
      min-width: 20px;
      padding: 0 6px;
      border-radius: var(--ns-radius-full);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
      letter-spacing: 0;
      text-align: center;
    }

    /* ---------- Energía ---------- */
    .ns-ctx__energia {
      display: grid;
      grid-template-columns: 96px minmax(0, 1fr);
      gap: var(--ns-space-4);
      align-items: center;
      border-color: var(--ns-brand-border);
      background:
        radial-gradient(120% 120% at 0% 0%, rgba(50, 213, 131, 0.12), rgba(50, 213, 131, 0) 60%), var(--ns-surface-tile);
    }
    .ns-ctx__anillo {
      position: relative;
      width: 96px;
      height: 96px;
      svg {
        width: 100%;
        height: 100%;
        transform: rotate(-90deg);
      }
    }
    .ns-ctx__anillo-pista,
    .ns-ctx__anillo-valor {
      fill: none;
      stroke-width: 8;
    }
    .ns-ctx__anillo-pista {
      stroke: rgba(255, 255, 255, 0.07);
    }
    .ns-ctx__anillo-valor {
      stroke: var(--ns-data-kcal);
      stroke-linecap: round;
      transition: stroke-dashoffset var(--ns-duration-slow) var(--ns-ease-out);
    }
    .ns-ctx__anillo-valor--exceso {
      stroke: var(--ns-warning);
    }
    .ns-ctx__anillo-centro {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      strong {
        color: var(--ns-text);
        font: 800 1.25rem/1.1 var(--ns-font-display);
      }
      span {
        color: var(--ns-text-tertiary);
        font: 500 0.75rem/1rem var(--ns-font-body);
      }
    }
    .ns-ctx__energia-datos {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }
    .ns-ctx__energia-valor {
      color: var(--ns-text);
      font: 800 1.375rem/1.75rem var(--ns-font-display);
      span {
        color: var(--ns-text-tertiary);
        font: 500 0.8125rem/1rem var(--ns-font-body);
      }
    }
    .ns-ctx__energia-resto {
      color: var(--ns-data-kcal-text);
      font: 600 0.8125rem/1.125rem var(--ns-font-body);
    }
    .ns-ctx__energia-resto--exceso {
      color: var(--ns-warning);
    }
    .ns-ctx__energia-nota {
      display: flex;
      gap: 4px;
      align-items: center;
      color: var(--ns-text-tertiary);
      font: 500 0.75rem/1rem var(--ns-font-body);
      svg {
        flex: none;
        color: var(--ns-data-activity);
      }
    }

    /* ---------- Macros: tres tarjetas iguales ---------- */
    .ns-ctx__macros {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--ns-space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .ns-ctx__macro {
      --ns-ctx-color: var(--ns-data-protein);
      --ns-ctx-fondo: var(--ns-data-protein-bg);
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
      padding: var(--ns-space-3) 10px;
      border: 1px solid var(--ns-border-tinted);
      border-top: 2px solid var(--ns-ctx-color);
      border-radius: var(--ns-radius-md);
      background: linear-gradient(180deg, var(--ns-ctx-fondo), transparent 70%);
    }
    .ns-ctx__macro[data-color='carbs'] {
      --ns-ctx-color: var(--ns-data-carbs);
      --ns-ctx-fondo: var(--ns-data-carbs-bg);
    }
    .ns-ctx__macro[data-color='fat'] {
      --ns-ctx-color: var(--ns-data-fat);
      --ns-ctx-fondo: var(--ns-data-fat-bg);
    }
    .ns-ctx__macro-nombre {
      display: flex;
      gap: 5px;
      align-items: center;
      overflow: hidden;
      color: var(--ns-text-secondary);
      font: 600 0.75rem/1rem var(--ns-font-body);
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .ns-ctx__macro-punto {
      flex: none;
      width: 6px;
      height: 6px;
      border-radius: var(--ns-radius-full);
      background: var(--ns-ctx-color);
    }
    .ns-ctx__macro-valor {
      color: var(--ns-text);
      font: 800 1.0625rem/1.25rem var(--ns-font-display);
      white-space: nowrap;
      small {
        margin-left: 1px;
        color: var(--ns-text-tertiary);
        font: 500 0.75rem/1rem var(--ns-font-body);
      }
    }
    .ns-ctx__comidas {
      display: flex;
      gap: 6px;
      align-items: center;
      padding-top: var(--ns-space-3);
      border-top: 1px solid var(--ns-border-tinted);
      color: var(--ns-text-secondary);
      font: 500 0.8125rem/1.125rem var(--ns-font-body);
      svg {
        flex: none;
        color: var(--ns-brand);
      }
    }

    /* ---------- Entrenamientos ---------- */
    .ns-ctx__entrenos {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .ns-ctx__entreno {
      display: flex;
      gap: var(--ns-space-3);
      align-items: center;
      padding: var(--ns-space-2);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-md);
      background: rgba(9, 34, 23, 0.5);
    }
    .ns-ctx__entreno--omitido {
      opacity: 0.6;
    }
    .ns-ctx__entreno-icono {
      display: grid;
      flex: none;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: var(--ns-radius-md);
      background: var(--ns-data-activity-bg);
      color: var(--ns-data-activity);
    }
    .ns-ctx__entreno-textos {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
      strong {
        overflow: hidden;
        color: var(--ns-text);
        font: 600 0.875rem/1.25rem var(--ns-font-body);
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      span {
        color: var(--ns-text-tertiary);
        font: 500 0.75rem/1rem var(--ns-font-body);
      }
    }
    .ns-ctx__entreno-estado {
      flex: none;
      padding: 2px 8px;
      border: 1px solid var(--ns-info-border);
      border-radius: var(--ns-radius-full);
      color: var(--ns-info);
      font: 600 0.6875rem/1rem var(--ns-font-body);
    }
    .ns-ctx__entreno-estado[data-estado='REALIZADO'] {
      border-color: var(--ns-brand-border);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
    .ns-ctx__entreno-estado[data-estado='OMITIDO'] {
      border-color: var(--ns-border-tinted);
      color: var(--ns-text-tertiary);
    }

    /* ---------- Restricciones, vacíos y aviso ---------- */
    .ns-ctx__restricciones {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ns-space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .ns-ctx__vacio {
      display: flex;
      gap: var(--ns-space-2);
      align-items: center;
      color: var(--ns-text-secondary);
      font: 500 0.8125rem/1.25rem var(--ns-font-body);
      svg {
        flex: none;
        color: var(--ns-brand);
      }
    }
    .ns-ctx__vacio--error {
      padding: var(--ns-space-3);
      border: 1px solid var(--ns-error-border);
      border-radius: var(--ns-radius-lg);
      background: var(--ns-error-bg);
      svg {
        color: var(--ns-error);
      }
    }
    .ns-ctx__aviso {
      display: flex;
      gap: var(--ns-space-2);
      align-items: flex-start;
      padding: var(--ns-space-3);
      border: 1px dashed var(--ns-brand-border);
      border-radius: var(--ns-radius-lg);
      color: var(--ns-text-secondary);
      font: 400 0.75rem/1.125rem var(--ns-font-body);
      svg {
        flex: none;
        margin-top: 1px;
        color: var(--ns-brand);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .ns-ctx__anillo-valor {
        transition: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PanelContextoComponent {
  private readonly seguimiento = inject(SeguimientoService);
  private readonly perfil = inject(PerfilService);

  protected readonly macros = MACROS;
  protected readonly circunferencia = CIRCUNFERENCIA;
  protected readonly n = formatearNumero;
  protected readonly fecha = formatearFecha(hoyLocal(), 'corta');

  protected readonly resumen = rxResource({ stream: () => this.seguimiento.resumen() });
  protected readonly preferencias = rxResource({ stream: () => this.perfil.preferencias() });
  protected readonly restricciones = computed(() =>
    this.preferencias.hasValue() ? restriccionesActivas(this.preferencias.value()) : [],
  );

  protected redondear(v: number | null | undefined): number {
    return Math.round(v ?? 0);
  }

  /** Parte del objetivo (0–1) para el anillo; sin objetivo, vacío. */
  protected fraccion(valor: number, objetivo: number): number {
    return objetivo > 0 ? Math.min(valor / objetivo, 1) : 0;
  }

  protected porcentaje(valor: number, objetivo: number): number {
    return objetivo > 0 ? Math.round((valor / objetivo) * 100) : 0;
  }

  protected hora(iso: string): string {
    return formatearFecha(iso, 'hora');
  }

  protected icono(e: EntrenamientoResponse): string {
    return ICONOS_DEPORTE[e.tipoActividadCodigo] ?? 'activity';
  }

  protected estado(e: EntrenamientoResponse): string {
    return ESTADOS_ENTRENO[e.estado];
  }
}
