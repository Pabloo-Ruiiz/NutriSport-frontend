import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon } from '@lucide/angular';

import type { ConversacionResumenResponse } from '@core/models';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsSkeletonComponent } from '@shared/ui/feedback/skeleton.component';
import { NsInputDirective } from '@shared/ui/form/input.directive';
import { NS_TABS } from '@shared/ui/nav/tabs.component';
import { fechaConversacion, filtrarConversaciones, tituloConversacion } from '../asistente';

type Pestana = 'activas' | 'archivadas';

/**
 * Historial de conversaciones del asistente (DESIGN.md «Asistente IA», columna de 296 px; en md y
 * xs va dentro de un drawer): "Nueva conversación" (verde), buscador en el cliente (título y vista
 * previa), pestañas Activas · Archivadas como segmentado de dos mitades iguales y cada conversación
 * con icono, título, fecha, vista previa y su menú (Renombrar, Archivar/Desarchivar, Eliminar).
 * Solo la lista hace scroll; la cabecera queda fija. No llama a la API: emite lo que pide el usuario.
 */
@Component({
  selector: 'app-lista-conversaciones',
  imports: [
    CdkMenu,
    CdkMenuItem,
    CdkMenuTrigger,
    FormsModule,
    LucideDynamicIcon,
    NgTemplateOutlet,
    NS_TABS,
    NsButtonComponent,
    NsInputDirective,
    NsSkeletonComponent,
  ],
  template: `
    <div class="ns-convs__cabecera">
      <button nsButton type="button" icon="square-pen" fullWidth class="ns-convs__nueva" (click)="nueva.emit()">
        Nueva conversación
      </button>
      <div class="ns-convs__buscador">
        <svg lucideIcon="search" [size]="18" aria-hidden="true"></svg>
        <input
          nsInput
          type="search"
          aria-label="Buscar conversaciones"
          placeholder="Buscar conversaciones"
          [ngModel]="busqueda()"
          (ngModelChange)="busqueda.set($event)"
        />
      </div>
    </div>

    <ns-tabs
      class="ns-convs__tabs"
      etiqueta="Conversaciones"
      [pestanas]="pestanas"
      [seleccionada]="archivadas() ? 'archivadas' : 'activas'"
      (seleccionadaChange)="cambiarPestana.emit($event === 'archivadas')"
    >
      <div class="ns-convs__panel" nsTabPanel="activas"><ng-container [ngTemplateOutlet]="lista" /></div>
      <div class="ns-convs__panel" nsTabPanel="archivadas"><ng-container [ngTemplateOutlet]="lista" /></div>
    </ns-tabs>

    <ng-template #lista>
      @if (cargando() && !conversaciones().length) {
        <div class="ns-convs__cargando" aria-busy="true" aria-label="Cargando conversaciones">
          @for (i of [1, 2, 3, 4]; track i) {
            <ns-skeleton shape="rect" height="64px" />
          }
        </div>
      } @else if (!filtradas().length) {
        <div class="ns-convs__vacio">
          <span class="ns-convs__vacio-icono" aria-hidden="true">
            <svg
              [lucideIcon]="busqueda().trim() ? 'search' : archivadas() ? 'archive' : 'message-square'"
              [size]="20"
            ></svg>
          </span>
          <p>{{ textoVacio() }}</p>
        </div>
      } @else {
        <ul class="ns-convs__lista" role="list">
          @for (c of filtradas(); track c.id) {
            <li class="ns-convs__item" [class.ns-convs__item--activa]="c.id === activaId()">
              <button
                type="button"
                class="ns-convs__abrir"
                [attr.aria-current]="c.id === activaId() ? 'page' : null"
                (click)="abrir.emit(c.id)"
              >
                <span class="ns-convs__icono" aria-hidden="true">
                  <svg [lucideIcon]="c.archivada ? 'archive' : 'message-square'" [size]="16"></svg>
                </span>
                <span class="ns-convs__textos">
                  <span class="ns-convs__fila">
                    <span class="ns-convs__titulo">{{ titulo(c.titulo) }}</span>
                    <span class="ns-convs__fecha">{{ fecha(c.ultimoMensajeEn) }}</span>
                  </span>
                  <span class="ns-convs__vista">{{ c.vistaPrevia || 'Sin mensajes todavía' }}</span>
                </span>
              </button>
              <button
                type="button"
                class="ns-convs__menu"
                [cdkMenuTriggerFor]="menu"
                [attr.aria-label]="'Opciones de ' + titulo(c.titulo)"
              >
                <svg lucideIcon="ellipsis" [size]="18" aria-hidden="true"></svg>
              </button>
              <ng-template #menu>
                <div class="ns-menu" cdkMenu>
                  <p class="ns-menu__titulo" aria-hidden="true">Conversación</p>
                  <button type="button" class="ns-menu__item" cdkMenuItem (cdkMenuItemTriggered)="renombrar.emit(c)">
                    <svg lucideIcon="pencil" [size]="18" aria-hidden="true"></svg>
                    <span class="ns-menu__texto">
                      Renombrar
                      <span class="ns-menu__detalle">Cambia el título</span>
                    </span>
                  </button>
                  <button type="button" class="ns-menu__item" cdkMenuItem (cdkMenuItemTriggered)="archivar.emit(c)">
                    <svg
                      [lucideIcon]="c.archivada ? 'archive-restore' : 'archive'"
                      [size]="18"
                      aria-hidden="true"
                    ></svg>
                    <span class="ns-menu__texto">
                      {{ c.archivada ? 'Desarchivar' : 'Archivar' }}
                      <span class="ns-menu__detalle">
                        {{ c.archivada ? 'Vuelve a Activas' : 'Pasa a Archivadas' }}
                      </span>
                    </span>
                  </button>
                  <hr class="ns-menu__separador" />
                  <button
                    type="button"
                    class="ns-menu__item ns-menu__item--peligro"
                    cdkMenuItem
                    (cdkMenuItemTriggered)="eliminar.emit(c)"
                  >
                    <svg lucideIcon="trash" [size]="18" aria-hidden="true"></svg>
                    <span class="ns-menu__texto">
                      Eliminar
                      <span class="ns-menu__detalle">Borra todos sus mensajes</span>
                    </span>
                  </button>
                </div>
              </ng-template>
            </li>
          }
        </ul>
      }
    </ng-template>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-4);
      height: 100%;
      min-height: 0;
    }
    p {
      margin: 0;
    }

    /* ---------- Cabecera fija ---------- */
    // Botón y buscador gemelos: mismo alto, borde, radio, letra e icono (en todas las pantallas).
    .ns-convs__cabecera {
      --ns-convs-alto: 44px;
      display: flex;
      flex: none;
      flex-direction: column;
      gap: var(--ns-space-2);
    }
    .ns-convs__cabecera .ns-convs__nueva {
      box-sizing: border-box;
      height: var(--ns-convs-alto);
      min-height: 0;
      padding: 0 var(--ns-space-4);
      border: 1px solid var(--ns-brand-strong);
      border-radius: var(--ns-radius-full);
      font: 600 0.875rem/1.25rem var(--ns-font-body);
    }
    .ns-convs__buscador {
      position: relative;
      svg {
        position: absolute;
        top: 50%;
        left: var(--ns-space-4);
        color: var(--ns-brand);
        transform: translateY(-50%);
        pointer-events: none;
      }
    }
    .ns-convs__cabecera .ns-convs__buscador input.ns-input {
      box-sizing: border-box;
      height: var(--ns-convs-alto);
      min-height: 0;
      padding: 0 var(--ns-space-4) 0 calc(var(--ns-space-4) + 18px + var(--ns-space-2));
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-full);
      background: rgba(9, 34, 23, 0.6);
      font: 500 0.875rem/1.25rem var(--ns-font-body);
      &:hover {
        border-color: var(--ns-brand-border);
      }
      &:focus {
        border-color: var(--ns-brand);
        box-shadow: 0 0 0 3px var(--ns-brand-bg);
      }
      // Sin la "×" nativa del type="search": no cuadra con el icono de la izquierda.
      &::-webkit-search-cancel-button {
        -webkit-appearance: none;
      }
    }

    /* ---------- Pestañas: segmentado de dos mitades iguales ---------- */
    .ns-convs__tabs {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-height: 0;
      ::ng-deep .ns-tabs__lista {
        flex: none;
        gap: 4px;
        padding: 4px;
        border: 1px solid var(--ns-border-tinted);
        border-radius: var(--ns-radius-full);
        background: rgba(9, 34, 23, 0.6);
      }
      ::ng-deep .ns-tabs__tab {
        flex: 1 1 0;
        justify-content: center;
        height: 34px;
        border-radius: var(--ns-radius-full);
        font-weight: 600;
        font-size: 0.8125rem;
        transition:
          background-color var(--ns-duration-fast) var(--ns-ease-out),
          color var(--ns-duration-fast) var(--ns-ease-out);
        &::after {
          display: none;
        }
      }
      ::ng-deep .ns-tabs__tab--activa {
        background: var(--ns-brand-bg);
        color: var(--ns-brand);
        box-shadow: inset 0 0 0 1px var(--ns-brand-border);
      }
    }
    // Solo la lista hace scroll (con una barra fina verde).
    .ns-convs__panel {
      flex: 1;
      min-height: 0;
      margin: 0 calc(-1 * var(--ns-space-2));
      padding: var(--ns-space-3) var(--ns-space-2) 0 !important;
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: var(--ns-brand-border) transparent;
    }

    /* ---------- Conversaciones ---------- */
    .ns-convs__lista {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin: 0;
      padding: 0 0 var(--ns-space-2);
      list-style: none;
    }
    .ns-convs__item {
      position: relative;
      display: flex;
      align-items: center;
      border: 1px solid transparent;
      border-radius: var(--ns-radius-lg);
      transition:
        background-color var(--ns-duration-fast) var(--ns-ease-out),
        border-color var(--ns-duration-fast) var(--ns-ease-out);
      &:hover {
        background: var(--ns-surface-tile);
        border-color: var(--ns-border-tinted);
      }
    }
    // Seleccionada: fondo y borde verdes, con una franja a la izquierda (no solo el color).
    .ns-convs__item--activa,
    .ns-convs__item--activa:hover {
      border-color: var(--ns-brand-border);
      background: var(--ns-brand-bg);
      &::before {
        content: '';
        position: absolute;
        top: 12px;
        bottom: 12px;
        left: -1px;
        width: 3px;
        border-radius: 0 var(--ns-radius-full) var(--ns-radius-full) 0;
        background: var(--ns-brand);
      }
    }
    .ns-convs__abrir {
      display: flex;
      flex: 1;
      gap: var(--ns-space-3);
      align-items: center;
      min-width: 0;
      padding: var(--ns-space-3) var(--ns-space-1) var(--ns-space-3) var(--ns-space-3);
      border: 0;
      background: transparent;
      color: inherit;
      text-align: left;
      cursor: pointer;
      &:focus-visible {
        border-radius: var(--ns-radius-lg);
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: -2px;
      }
    }
    .ns-convs__icono {
      display: grid;
      flex: none;
      place-items: center;
      width: 32px;
      height: 32px;
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-md);
      background: var(--ns-surface-tile);
      color: var(--ns-text-tertiary);
    }
    .ns-convs__item--activa .ns-convs__icono {
      border-color: var(--ns-brand);
      background: var(--ns-brand);
      color: var(--ns-brand-surface);
    }
    .ns-convs__textos {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .ns-convs__fila {
      display: flex;
      gap: var(--ns-space-2);
      align-items: baseline;
      justify-content: space-between;
    }
    .ns-convs__titulo,
    .ns-convs__vista {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .ns-convs__titulo {
      color: var(--ns-text);
      font: 600 0.875rem/1.25rem var(--ns-font-body);
    }
    .ns-convs__fecha {
      flex: none;
      color: var(--ns-text-tertiary);
      font: 500 0.6875rem/1rem var(--ns-font-body);
      font-variant-numeric: tabular-nums;
    }
    .ns-convs__item--activa .ns-convs__fecha {
      color: var(--ns-brand);
    }
    .ns-convs__vista {
      color: var(--ns-text-tertiary);
      font: 400 0.8125rem/1.125rem var(--ns-font-body);
    }
    .ns-convs__item--activa .ns-convs__vista {
      color: var(--ns-text-secondary);
    }
    .ns-convs__menu {
      display: inline-flex;
      flex: none;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      margin-right: var(--ns-space-1);
      border: 0;
      border-radius: var(--ns-radius-full);
      background: transparent;
      color: var(--ns-text-tertiary);
      cursor: pointer;
      transition:
        opacity var(--ns-duration-fast) var(--ns-ease-out),
        background-color var(--ns-duration-fast) var(--ns-ease-out);
      &:hover,
      &[aria-expanded='true'] {
        background: var(--ns-brand-bg);
        color: var(--ns-brand);
      }
      &:focus-visible {
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: 1px;
      }
    }
    // Con ratón, el ⋯ aparece al pasar por encima (en táctil, siempre visible).
    @media (hover: hover) {
      .ns-convs__item:not(:hover):not(:focus-within):not(.ns-convs__item--activa)
        .ns-convs__menu:not([aria-expanded='true']) {
        opacity: 0;
      }
    }

    /* ---------- Estados ---------- */
    .ns-convs__vacio {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-3);
      align-items: center;
      padding: var(--ns-space-8) var(--ns-space-3);
      color: var(--ns-text-secondary);
      font-size: 0.8125rem;
      line-height: 1.25rem;
      text-align: center;
    }
    .ns-convs__vacio-icono {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border: 1px dashed var(--ns-brand-border);
      border-radius: var(--ns-radius-full);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
    .ns-convs__cargando {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-2);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListaConversacionesComponent {
  readonly conversaciones = input.required<readonly ConversacionResumenResponse[]>();
  readonly activaId = input<string | null>(null);
  /** Pestaña Archivadas. */
  readonly archivadas = input(false);
  readonly cargando = input(false);

  readonly nueva = output<void>();
  readonly abrir = output<string>();
  readonly cambiarPestana = output<boolean>();
  readonly renombrar = output<ConversacionResumenResponse>();
  readonly archivar = output<ConversacionResumenResponse>();
  readonly eliminar = output<ConversacionResumenResponse>();

  protected readonly pestanas: { valor: Pestana; etiqueta: string; icono: string }[] = [
    { valor: 'activas', etiqueta: 'Activas', icono: 'message-square' },
    { valor: 'archivadas', etiqueta: 'Archivadas', icono: 'archive' },
  ];
  protected readonly busqueda = signal('');
  protected readonly filtradas = computed(() => filtrarConversaciones(this.conversaciones(), this.busqueda()));
  protected readonly textoVacio = computed(() => {
    if (this.busqueda().trim()) return 'Ninguna conversación coincide con la búsqueda.';
    return this.archivadas()
      ? 'No tienes conversaciones archivadas.'
      : 'Aún no tienes conversaciones. Empieza una nueva para preguntar al asistente.';
  });

  protected readonly titulo = tituloConversacion;
  protected fecha(ultimoMensajeEn: string | null): string {
    return fechaConversacion(ultimoMensajeEn);
  }
}
