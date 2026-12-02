import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';

import type { ComidaPendienteResponse, RegistroComidaResponse, TipoComida } from '@core/models';
import { KcalPipe } from '@shared/pipes/kcal.pipe';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NS_CARD } from '@shared/ui/card/card.component';
import { NsEmptyStateComponent } from '@shared/ui/feedback/empty-state.component';
import { MealCardComponent } from '../../comidas/componentes/meal-card.component';
import { franjasDelDia } from '../dashboard';

/**
 * Comidas del día (DESIGN.md §7.4): timeline por franja en el orden del día con las tarjetas
 * `meal`; las franjas fijas vacías llevan "Añadir" (al registro con el tipo y la fecha). Arriba,
 * "Buscar alimento" (secondary). Sin comidas, el estado vacío con "Registrar comida" (primary,
 * verde). La foto del plato queda en el botón de cámara de la cabecera y de la barra inferior.
 *
 * Las comidas del plan pendientes (resumen.comidasPlanificadasPendientes) van en su franja como
 * "Del plan: {receta} · {kcal} kcal" con "Marcar comida" (emite `marcar`; el dashboard hace el POST
 * …/registrar y recarga el resumen). Sin menuId no se pueden marcar.
 */
@Component({
  selector: 'app-comidas-hoy',
  imports: [
    KcalPipe,
    LucideDynamicIcon,
    MealCardComponent,
    NS_CARD,
    NsButtonComponent,
    NsEmptyStateComponent,
    RouterLink,
  ],
  template: `
    <ns-card>
      <h3 nsCardTitulo>{{ titulo() }}</h3>
      <p nsCardSubtitulo>
        {{ comidas().length === 1 ? '1 registrada' : comidas().length + ' registradas' }}
      </p>
      <a
        nsCardAcciones
        nsButton
        variant="secondary"
        size="sm"
        icon="search"
        routerLink="/comidas/nueva"
        [queryParams]="params()"
        >Buscar alimento</a
      >

      @if (comidas().length === 0 && pendientes().length === 0) {
        <ns-empty-state
          [nivelTitulo]="4"
          icon="utensils"
          [titulo]="esHoy() ? 'Aún no has registrado comidas hoy' : 'No hay comidas este día'"
          descripcion="Registra lo que has comido para ver cómo vas frente a tu objetivo."
        >
          <a nsButton icon="plus" routerLink="/comidas/nueva" [queryParams]="params()">Registrar comida</a>
        </ns-empty-state>
      } @else {
        <ol class="ns-ch__timeline" role="list">
          @for (f of franjas(); track f.tipo) {
            <li class="ns-ch__franja" [class.ns-ch__franja--llena]="f.comidas.length > 0">
              <div class="ns-ch__franja-cabecera">
                <h4 class="ns-ch__franja-nombre">{{ f.etiqueta }}</h4>
                @if (f.hora) {
                  <span class="ns-ch__franja-hora ns-tnum">{{ f.hora }}</span>
                }
              </div>
              @if (pendientesPorTipo().get(f.tipo); as plan) {
                <ul class="ns-ch__plan" role="list">
                  @for (p of plan; track p.id) {
                    <li class="ns-ch__pendiente">
                      <svg class="ns-ch__plan-icono" lucideIcon="calendar" [size]="16" aria-hidden="true"></svg>
                      <span class="ns-ch__plan-texto">
                        Del plan: <strong>{{ p.receta.nombre }}</strong> · {{ p.nutrientes.kcal | kcal }}
                      </span>
                      <button
                        nsButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        icon="check"
                        [disabled]="!p.menuId"
                        [loading]="marcando() === p.id"
                        [attr.aria-label]="'Marcar comida: ' + p.receta.nombre"
                        (click)="marcar.emit(p)"
                      >
                        Marcar comida
                      </button>
                    </li>
                  }
                </ul>
              }
              @if (f.comidas.length) {
                <ul class="ns-ch__comidas" role="list">
                  @for (c of f.comidas; track c.id) {
                    <li>
                      <app-meal-card
                        [comida]="c"
                        (ver)="ver.emit($event)"
                        (editar)="editar.emit($event)"
                        (duplicar)="duplicar.emit($event)"
                        (eliminar)="eliminar.emit($event)"
                      />
                    </li>
                  }
                </ul>
              } @else if (!pendientesPorTipo().has(f.tipo)) {
                <a class="ns-ch__anadir" routerLink="/comidas/nueva" [queryParams]="params(f.tipo)">
                  <svg lucideIcon="plus" [size]="16" aria-hidden="true"></svg>
                  Añadir {{ f.etiqueta.toLowerCase() }}
                </a>
              }
            </li>
          }
        </ol>
      }
    </ns-card>
  `,
  styles: `
    @use 'abstracts/breakpoints' as bp;

    :host {
      display: block;
    }
    .ns-ch__timeline {
      display: flex;
      flex-direction: column;
      margin: var(--ns-space-2) 0 0;
      padding: 0;
      list-style: none;
    }
    // Línea de tiempo: un raíl a la izquierda con un punto por franja (relleno en verde si tiene
    // comidas, hueco si no). El estado también lo dice el contenido (comida o "Añadir").
    .ns-ch__franja {
      position: relative;
      display: grid;
      grid-template-columns: 112px minmax(0, 1fr);
      align-items: start;
      gap: var(--ns-space-3);
      padding: var(--ns-space-3) 0 var(--ns-space-3) var(--ns-space-6);
      &::before {
        content: '';
        position: absolute;
        top: 22px;
        left: 7px;
        width: 10px;
        height: 10px;
        border: 2px solid var(--ns-border-strong);
        border-radius: var(--ns-radius-full);
        background: var(--ns-surface);
      }
      &::after {
        content: '';
        position: absolute;
        top: 38px;
        bottom: -18px;
        left: 12px;
        width: 1px;
        background: var(--ns-border);
      }
      &:last-child::after {
        display: none;
      }
      @include bp.down(sm) {
        grid-template-columns: minmax(0, 1fr);
        gap: var(--ns-space-2);
        padding-left: var(--ns-space-5);
        &::before {
          top: 17px;
          left: 1px;
        }
        &::after {
          top: 33px;
          left: 6px;
        }
      }
    }
    .ns-ch__franja--llena::before {
      border-color: var(--ns-brand);
      background: var(--ns-brand);
      outline: 4px solid var(--ns-brand-bg);
    }
    .ns-ch__franja--llena .ns-ch__franja-nombre {
      color: var(--ns-text);
    }
    .ns-ch__franja-cabecera {
      display: flex;
      flex-direction: column;
      padding-top: var(--ns-space-2);
      @include bp.down(sm) {
        flex-direction: row;
        gap: var(--ns-space-2);
        padding-top: 0;
      }
    }
    .ns-ch__franja-nombre {
      margin: 0;
      color: var(--ns-text-secondary);
      font: 600 0.875rem/1.25rem var(--ns-font-body);
    }
    .ns-ch__franja-hora {
      color: var(--ns-text-secondary);
      font-size: 0.8125rem;
    }
    .ns-ch__comidas {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .ns-ch__plan {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-2);
      margin: 0 0 var(--ns-space-2);
      padding: 0;
      list-style: none;
    }
    .ns-ch__pendiente {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ns-space-2);
      padding: var(--ns-space-2) var(--ns-space-3);
      border: 1px dashed var(--ns-border-strong);
      border-radius: var(--ns-radius-lg);
      background: var(--ns-surface-muted);
    }
    .ns-ch__plan-icono {
      flex-shrink: 0;
      color: var(--ns-text-secondary);
    }
    .ns-ch__plan-texto {
      flex: 1;
      min-width: 0;
      color: var(--ns-text-secondary);
      font-size: 0.8125rem;
      overflow-wrap: anywhere;
      strong {
        color: var(--ns-text);
        font-weight: 600;
      }
    }
    .ns-ch__anadir {
      display: flex;
      align-items: center;
      gap: var(--ns-space-2);
      min-height: 48px;
      padding: 0 var(--ns-space-4);
      border: 1px dashed var(--ns-border-strong);
      border-radius: var(--ns-radius-lg);
      color: var(--ns-text-secondary);
      text-decoration: none;
      transition:
        border-color var(--ns-duration-fast) var(--ns-ease-out),
        background-color var(--ns-duration-fast) var(--ns-ease-out),
        color var(--ns-duration-fast) var(--ns-ease-out);
      svg {
        color: var(--ns-brand);
      }
      &:hover {
        border-color: var(--ns-brand-border);
        background: var(--ns-brand-bg);
        color: var(--ns-text);
      }
      &:focus-visible {
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: 2px;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComidasHoyComponent {
  readonly comidas = input.required<RegistroComidaResponse[]>();
  /** Comidas del plan del día aún sin registrar (resumen.comidasPlanificadasPendientes). */
  readonly pendientes = input<readonly ComidaPendienteResponse[]>([]);
  /** Id de la comida planificada que se está marcando (botón con spinner). */
  readonly marcando = input<string | null>(null);
  /** Día que se muestra ("AAAA-MM-DD"). */
  readonly fecha = input.required<string>();
  readonly esHoy = input(true);
  /** URL a la que vuelve el registro tras guardar (p. ej. "/inicio?fecha=2026-11-20"). */
  readonly volver = input('/inicio');
  /** Franjas del perfil (solo estas, más las que tengan comidas); null = las de siempre. */
  readonly tiposComida = input<readonly TipoComida[] | null>(null);

  readonly ver = output<RegistroComidaResponse>();
  readonly editar = output<RegistroComidaResponse>();
  readonly duplicar = output<RegistroComidaResponse>();
  readonly eliminar = output<RegistroComidaResponse>();
  /** "Marcar comida" en una comida del plan. */
  readonly marcar = output<ComidaPendienteResponse>();

  protected readonly titulo = computed(() => (this.esHoy() ? 'Comidas de hoy' : 'Comidas del día'));
  protected readonly pendientesPorTipo = computed(() => {
    const porTipo = new Map<TipoComida, ComidaPendienteResponse[]>();
    for (const p of this.pendientes()) {
      const tipo = p.tipoComida ?? 'OTRO';
      porTipo.set(tipo, [...(porTipo.get(tipo) ?? []), p]);
    }
    return porTipo;
  });
  protected readonly franjas = computed(() =>
    franjasDelDia(this.comidas(), [...this.pendientesPorTipo().keys()], this.tiposComida() ?? undefined),
  );

  /** Parámetros del registro: fecha, vuelta y, si se indica, el tipo de comida. */
  protected params(tipoComida?: string): Record<string, string> {
    return { ...(tipoComida ? { tipoComida } : {}), fecha: this.fecha(), volver: this.volver() };
  }
}
