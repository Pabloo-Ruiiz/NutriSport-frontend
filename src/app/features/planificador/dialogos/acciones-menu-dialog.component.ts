import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { MenuResponse } from '@core/models';
import { NsPanelMarcaComponent } from '@shared/ui/overlay/panel-marca.component';

/** Acciones del menú de la semana (⋯ del planificador). */
export type AccionMenu = 'generar' | 'favorito' | 'renombrar' | 'duplicar' | 'archivar' | 'eliminar';

export interface OpcionAccionMenu {
  accion: AccionMenu;
  icono: string;
  texto: string;
  detalle: string;
  peligro?: boolean;
}

export interface GrupoAccionesMenu {
  titulo: string;
  opciones: OpcionAccionMenu[];
}

/** Las acciones agrupadas, con los textos según el estado del menú (mismo orden en escritorio y móvil). */
export function gruposAccionesMenu(menu: MenuResponse): GrupoAccionesMenu[] {
  return [
    {
      titulo: 'Planificar',
      opciones: [
        { accion: 'generar', icono: 'sparkles', texto: 'Generar otro menú', detalle: 'Con tu perfil y preferencias' },
        {
          accion: 'duplicar',
          icono: 'copy',
          texto: 'Duplicar en otra semana',
          detalle: 'Copia las comidas a otras fechas',
        },
      ],
    },
    {
      titulo: 'Organizar',
      opciones: [
        {
          accion: 'favorito',
          icono: 'heart',
          texto: menu.favorito ? 'Quitar de favoritos' : 'Guardar como favorito',
          detalle: menu.favorito ? 'Deja de destacarlo' : 'Para reutilizarlo más adelante',
        },
        { accion: 'renombrar', icono: 'pencil', texto: 'Renombrar', detalle: menu.nombre },
        {
          accion: 'archivar',
          icono: 'archive',
          texto: menu.estado === 'ARCHIVADO' ? 'Reactivar' : 'Archivar',
          detalle: menu.estado === 'ARCHIVADO' ? 'Vuelve a estar activo' : 'Se guarda sin borrar nada',
        },
      ],
    },
    {
      titulo: 'Zona peligrosa',
      opciones: [
        {
          accion: 'eliminar',
          icono: 'trash',
          texto: 'Eliminar',
          detalle: 'Tus comidas registradas se conservan',
          peligro: true,
        },
      ],
    },
  ];
}

/**
 * Acciones del menú en un panel inferior (móvil): filas de 56 px con icono, texto y una línea de
 * ayuda; «Eliminar» en rojo (pide confirmación quien la ejecuta). Se cierra con la acción elegida.
 */
@Component({
  selector: 'app-acciones-menu-dialog',
  imports: [LucideDynamicIcon, NsPanelMarcaComponent],
  template: `
    <ns-panel-marca icono="calendar-days" overline="Menú de la semana" [subtitulo]="menu.nombre">
      @for (grupo of grupos; track grupo.titulo) {
        <section class="ns-am__grupo" [attr.aria-label]="grupo.titulo">
          <p class="ns-am__titulo" aria-hidden="true">{{ grupo.titulo }}</p>
          @for (o of grupo.opciones; track o.accion) {
            <button
              type="button"
              class="ns-am__opcion"
              [class.ns-am__opcion--peligro]="o.peligro"
              (click)="ref.close(o.accion)"
            >
              <span class="ns-am__icono" aria-hidden="true"><svg [lucideIcon]="o.icono" [size]="18"></svg></span>
              <span class="ns-am__textos">
                <span class="ns-am__texto">{{ o.texto }}</span>
                <span class="ns-am__detalle">{{ o.detalle }}</span>
              </span>
              <svg class="ns-am__chevron" lucideIcon="chevron-right" [size]="16" aria-hidden="true"></svg>
            </button>
          }
        </section>
      }
    </ns-panel-marca>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 0;
    }
    .ns-am__grupo {
      display: flex;
      flex-direction: column;
      gap: 4px;
      & + & {
        margin-top: var(--ns-space-4);
      }
    }
    .ns-am__titulo {
      margin: 0 0 4px;
      color: var(--ns-text-tertiary);
      font: 700 0.6875rem/1rem var(--ns-font-body);
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .ns-am__opcion {
      display: flex;
      align-items: center;
      gap: var(--ns-space-3);
      width: 100%;
      min-height: 56px;
      padding: var(--ns-space-2) var(--ns-space-3);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      background: rgba(5, 13, 10, 0.5);
      color: var(--ns-text);
      font: inherit;
      text-align: left;
      cursor: pointer;
      &:active {
        background: var(--ns-brand-bg);
      }
      &:focus-visible {
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: 2px;
      }
    }
    .ns-am__icono {
      display: grid;
      flex-shrink: 0;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
    .ns-am__textos {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }
    .ns-am__texto {
      font: 600 0.9375rem/1.25rem var(--ns-font-body);
    }
    .ns-am__detalle {
      overflow: hidden;
      color: var(--ns-text-tertiary);
      font-size: 0.75rem;
      line-height: 1rem;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ns-am__chevron {
      flex-shrink: 0;
      color: var(--ns-text-tertiary);
    }
    .ns-am__opcion--peligro {
      border-color: var(--ns-error-border);
      .ns-am__icono {
        background: var(--ns-error-bg);
        color: var(--ns-error);
      }
      .ns-am__texto {
        color: var(--ns-error);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccionesMenuDialogComponent {
  protected readonly ref = inject<DialogRef<AccionMenu>>(DialogRef);
  protected readonly menu = inject<{ menu: MenuResponse }>(DIALOG_DATA).menu;
  protected readonly grupos = gruposAccionesMenu(this.menu);
}
