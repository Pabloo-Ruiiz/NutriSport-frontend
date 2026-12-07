import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import { type FiltrosAlimentos, GRUPOS_FILTRO, type GrupoFiltro, type OpcionFiltro } from '../alimentos-admin';

/**
 * Contenido del panel «Filtros» de alimentos: un grupo por filtro, en el orden de GRUPOS_FILTRO
 * (Origen · Alérgenos · Estado · Visibilidad), con sus opciones como casillas de selección única de
 * 48 px en una rejilla simétrica («Todos» a lo ancho, el resto en dos columnas iguales); la elegida,
 * en verde con check, y el grupo con un filtro puesto, con borde verde. Edita un borrador (`valor`):
 * la página lo aplica con «Aplicar filtros».
 */
@Component({
  selector: 'app-filtros-alimentos',
  imports: [LucideDynamicIcon],
  template: `
    @for (g of grupos; track g.clave) {
      <fieldset class="ns-fa__grupo" [class.ns-fa__grupo--activo]="valor()[g.clave] !== null">
        <legend class="ns-fa__cabecera">
          <span class="ns-fa__icono" aria-hidden="true"><svg [lucideIcon]="g.icono" [size]="18"></svg></span>
          <span class="ns-fa__textos">
            <span class="ns-fa__titulo">{{ g.titulo }}</span>
            <span class="ns-fa__ayuda">{{ g.ayuda }}</span>
          </span>
        </legend>
        <div class="ns-fa__opciones" role="radiogroup" [attr.aria-label]="g.titulo">
          @for (o of g.opciones; track o.etiqueta) {
            <button
              type="button"
              role="radio"
              class="ns-fa__opcion"
              [class.ns-fa__opcion--todas]="o.valor === null"
              [class.ns-fa__opcion--elegida]="elegida(g, o)"
              [attr.aria-checked]="elegida(g, o)"
              (click)="elegir(g, o)"
            >
              <span class="ns-fa__marca" aria-hidden="true">
                @if (elegida(g, o)) {
                  <svg lucideIcon="check" [size]="14"></svg>
                } @else if (o.icono) {
                  <svg [lucideIcon]="o.icono" [size]="14"></svg>
                } @else {
                  <svg lucideIcon="circle-dot" [size]="14"></svg>
                }
              </span>
              <span class="ns-fa__etiqueta">{{ o.etiqueta }}</span>
            </button>
          }
        </div>
      </fieldset>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-3);
    }
    .ns-fa__grupo {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-3);
      min-width: 0;
      margin: 0;
      padding: var(--ns-space-4);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      background: var(--ns-surface-tinted);
      transition: border-color var(--ns-duration-fast) var(--ns-ease-out);
    }
    .ns-fa__grupo--activo {
      border-color: var(--ns-brand-border);
    }
    .ns-fa__cabecera {
      display: flex;
      float: left;
      align-items: center;
      gap: var(--ns-space-3);
      width: 100%;
      padding: 0;
    }
    .ns-fa__icono {
      display: inline-flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-md);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
    .ns-fa__textos {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .ns-fa__titulo {
      font: 700 0.9375rem/1.25rem var(--ns-font-display);
    }
    .ns-fa__ayuda {
      color: var(--ns-text-tertiary);
      font-size: 0.75rem;
      line-height: 1rem;
    }
    /* Rejilla simétrica: «Todos» a lo ancho; el resto, en dos columnas iguales. */
    .ns-fa__opciones {
      display: grid;
      clear: both;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--ns-space-2);
    }
    .ns-fa__opcion {
      display: flex;
      align-items: center;
      gap: var(--ns-space-2);
      min-width: 0;
      height: 48px;
      padding: 0 var(--ns-space-3);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-md);
      background: var(--ns-surface-tile);
      color: var(--ns-text-secondary);
      font: 600 0.875rem/1.125rem var(--ns-font-body);
      text-align: left;
      cursor: pointer;
      transition:
        border-color var(--ns-duration-fast) var(--ns-ease-out),
        background-color var(--ns-duration-fast) var(--ns-ease-out),
        color var(--ns-duration-fast) var(--ns-ease-out);
      &:hover {
        border-color: var(--ns-brand-border);
        color: var(--ns-text);
      }
      &:focus-visible {
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: 2px;
      }
    }
    .ns-fa__opcion--todas {
      grid-column: 1 / -1;
    }
    .ns-fa__marca {
      display: inline-flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: 26px;
      height: 26px;
      border-radius: var(--ns-radius-full);
      background: var(--ns-surface-muted);
      color: var(--ns-text-tertiary);
    }
    .ns-fa__etiqueta {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ns-fa__opcion--elegida {
      border-color: var(--ns-brand);
      background: var(--ns-brand-bg);
      box-shadow: inset 0 0 0 1px var(--ns-brand);
      color: var(--ns-brand);
      &:hover {
        color: var(--ns-brand);
      }
      .ns-fa__marca {
        background: var(--ns-action-primary);
        color: var(--ns-text-on-accent);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .ns-fa__grupo,
      .ns-fa__opcion {
        transition: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FiltrosAlimentosComponent {
  /** Borrador de los filtros. */
  readonly valor = model.required<FiltrosAlimentos>();

  protected readonly grupos = GRUPOS_FILTRO;

  protected elegida(g: GrupoFiltro, o: OpcionFiltro<unknown>): boolean {
    return this.valor()[g.clave] === o.valor;
  }

  protected elegir(g: GrupoFiltro, o: OpcionFiltro<unknown>): void {
    this.valor.update((v) => ({ ...v, [g.clave]: o.valor }));
  }
}
