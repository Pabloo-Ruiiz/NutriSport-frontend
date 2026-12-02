import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { AlimentoFrecuenteResponse } from '@core/models';
import { formatearNumero } from '@shared/pipes/formato';
import { NS_CARD } from '@shared/ui/card/card.component';
import { NsSourceBadgeComponent, type NsFuenteDato } from '@shared/ui/data/source-badge.component';
import { NsSourcesNoteComponent } from '@shared/ui/data/sources-note.component';

/**
 * Los 10 alimentos más consumidos del periodo (DESIGN.md «Estadísticas»): ranking con la posición
 * (las tres primeras, destacadas), el nombre y la fuente, las veces registrado y una barra con su %
 * de la energía. Se lee como lista (no tabla) para que en móvil no haya scroll horizontal.
 */
@Component({
  selector: 'app-top-alimentos',
  imports: [LucideDynamicIcon, NS_CARD, NsSourceBadgeComponent, NsSourcesNoteComponent],
  template: `
    <ns-card>
      <h3 nsCardTitulo>Alimentos más consumidos</h3>
      <p nsCardSubtitulo>Por número de registros, con su parte de la energía</p>
      @if (filas().length) {
        <ol class="ns-top" aria-label="Alimentos más consumidos">
          @for (a of filas(); track a.alimentoId; let i = $index) {
            <li class="ns-top__fila" [class.ns-top__fila--podio]="i < 3">
              <span class="ns-top__puesto ns-tnum" aria-hidden="true">{{ i + 1 }}</span>
              <div class="ns-top__cuerpo">
                <p class="ns-top__nombre">
                  <span class="ns-top__texto">{{ a.nombre }}</span>
                  @if (a.fuente) {
                    <ns-source-badge [fuente]="fuente(a)" />
                  }
                </p>
                <span class="ns-top__barra" aria-hidden="true">
                  <span [style.width.%]="a.ancho"></span>
                </span>
              </div>
              <p class="ns-top__datos ns-tnum">
                <strong>{{ n(a.porcentajeEnergia, 1) }} %</strong>
                <span>{{ a.veces }} {{ a.veces === 1 ? 'vez' : 'veces' }}</span>
              </p>
            </li>
          }
        </ol>
        <ns-sources-note class="ns-top__atribucion" [fuentes]="fuentes()" />
      } @else {
        <p class="ns-top__vacio">
          <svg lucideIcon="utensils" [size]="18" aria-hidden="true"></svg>
          Sin alimentos registrados en el periodo.
        </p>
      }
    </ns-card>
  `,
  styles: `
    :host {
      display: block;
    }
    p {
      margin: 0;
    }
    .ns-top {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .ns-top__fila {
      display: grid;
      grid-template-columns: 28px minmax(0, 1fr) auto;
      gap: var(--ns-space-3);
      align-items: center;
      padding: var(--ns-space-2) var(--ns-space-3);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      background: rgba(9, 34, 23, 0.45);
      transition: border-color var(--ns-duration-fast) var(--ns-ease-out);
      &:hover {
        border-color: var(--ns-brand-border);
      }
    }
    .ns-top__puesto {
      display: grid;
      place-items: center;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.06);
      color: var(--ns-text-secondary);
      font: 800 0.8125rem/1 var(--ns-font-display);
    }
    .ns-top__fila--podio .ns-top__puesto {
      background: var(--ns-brand);
      color: var(--ns-brand-surface);
    }
    .ns-top__cuerpo {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }
    .ns-top__nombre {
      display: flex;
      align-items: center;
      gap: var(--ns-space-2);
      min-width: 0;
      color: var(--ns-text);
      font: 600 0.875rem/1.25rem var(--ns-font-body);
    }
    .ns-top__texto {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    ns-source-badge {
      flex-shrink: 0;
    }
    .ns-top__barra {
      display: block;
      height: 6px;
      overflow: hidden;
      border-radius: var(--ns-radius-full);
      background: rgba(255, 255, 255, 0.06);
      > span {
        display: block;
        height: 100%;
        border-radius: inherit;
        background: linear-gradient(90deg, var(--ns-brand-strong), var(--ns-brand));
      }
    }
    .ns-top__datos {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      min-width: 4.5rem;
      color: var(--ns-text-tertiary);
      font-size: 0.75rem;
      line-height: 1rem;
      strong {
        color: var(--ns-text);
        font: 800 0.9375rem/1.25rem var(--ns-font-display);
      }
    }
    .ns-top__atribucion {
      margin-top: var(--ns-space-3);
    }
    .ns-top__vacio {
      display: flex;
      align-items: center;
      gap: var(--ns-space-2);
      padding: var(--ns-space-4);
      border: 1px dashed var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      color: var(--ns-text-secondary);
      svg {
        color: var(--ns-brand);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TopAlimentosComponent {
  readonly alimentos = input.required<AlimentoFrecuenteResponse[]>();

  protected readonly n = formatearNumero;
  protected readonly fuentes = computed(() => this.alimentos().map((a) => a.fuente));
  /** La barra se escala sobre el que más energía aporta (el primero llena la barra). */
  protected readonly filas = computed(() => {
    const lista = this.alimentos();
    const max = Math.max(1, ...lista.map((a) => a.porcentajeEnergia));
    return lista.map((a) => ({ ...a, ancho: Math.max(4, (a.porcentajeEnergia / max) * 100) }));
  });
  /** La API da la fuente como texto (FuenteAlimento). */
  protected readonly fuente = (a: AlimentoFrecuenteResponse) => a.fuente as NsFuenteDato;
}
