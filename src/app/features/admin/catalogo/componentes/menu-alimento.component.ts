import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import type { ConnectedPosition } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, booleanAttribute, input, output } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { AlimentoResponse } from '@core/models';

/**
 * Botón «⋯» de un alimento con su menú contextual (estilos globales .ns-menu): cabecera con el
 * nombre; Ver ficha · Revisar alérgenos (ámbar si está pendiente) · Editar (verde, la principal) ·
 * — · Eliminar (rojo, al final y con confirmación). «Eliminar» no se ofrece en un alimento ya
 * desactivado. No hay «Activar/Desactivar»: la API solo desactiva al eliminar uno ya usado.
 */
@Component({
  selector: 'app-menu-alimento',
  imports: [CdkMenu, CdkMenuItem, CdkMenuTrigger, LucideDynamicIcon],
  template: `
    <button
      type="button"
      class="ns-ma__boton"
      [class.ns-ma__boton--ocupado]="ocupado()"
      [cdkMenuTriggerFor]="menu"
      [cdkMenuPosition]="posicion"
      [disabled]="ocupado()"
      [attr.aria-label]="'Más acciones de ' + alimento().nombre"
    >
      <svg lucideIcon="ellipsis" [size]="20" aria-hidden="true"></svg>
    </button>

    <ng-template #menu>
      <div class="ns-menu" cdkMenu>
        <span class="ns-menu__titulo">{{ alimento().nombre }}</span>
        <button type="button" class="ns-menu__item" cdkMenuItem (cdkMenuItemTriggered)="ver.emit()">
          <svg lucideIcon="eye" [size]="18" aria-hidden="true"></svg>
          <span class="ns-menu__texto">
            Ver ficha
            <span class="ns-menu__detalle">Nutrientes, raciones y alérgenos</span>
          </span>
        </button>
        <button
          type="button"
          class="ns-menu__item"
          [class.ns-ma__aviso]="!alimento().alergenosRevisados"
          cdkMenuItem
          (cdkMenuItemTriggered)="revisar.emit()"
        >
          <svg lucideIcon="shield-check" [size]="18" aria-hidden="true"></svg>
          <span class="ns-menu__texto">
            Revisar alérgenos
            <span class="ns-menu__detalle">{{
              alimento().alergenosRevisados ? 'Ya revisados' : 'Pendiente de revisión'
            }}</span>
          </span>
        </button>
        <button type="button" class="ns-menu__item ns-ma__principal" cdkMenuItem (cdkMenuItemTriggered)="editar.emit()">
          <svg lucideIcon="pencil" [size]="18" aria-hidden="true"></svg>
          <span class="ns-menu__texto">
            Editar
            <span class="ns-menu__detalle">Nombre, categoría y valores</span>
          </span>
        </button>
        @if (alimento().activo) {
          <hr class="ns-menu__separador" />
          <button
            type="button"
            class="ns-menu__item ns-menu__item--peligro"
            cdkMenuItem
            (cdkMenuItemTriggered)="eliminar.emit()"
          >
            <svg lucideIcon="trash" [size]="18" aria-hidden="true"></svg>
            <span class="ns-menu__texto">
              Eliminar
              <span class="ns-menu__detalle">Se desactiva si ya se ha usado</span>
            </span>
          </button>
        }
      </div>
    </ng-template>
  `,
  styles: `
    :host {
      display: inline-flex;
    }
    .ns-ma__boton {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-full);
      background: var(--ns-surface-tile);
      color: var(--ns-text-secondary);
      cursor: pointer;
      transition:
        border-color var(--ns-duration-fast) var(--ns-ease-out),
        color var(--ns-duration-fast) var(--ns-ease-out),
        background-color var(--ns-duration-fast) var(--ns-ease-out);
      &:hover,
      &[aria-expanded='true'] {
        border-color: var(--ns-brand-border);
        background: var(--ns-brand-bg);
        color: var(--ns-brand);
      }
      &:focus-visible {
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: 2px;
      }
      &:disabled {
        cursor: progress;
        opacity: 0.5;
      }
      @media (pointer: coarse) {
        width: 44px;
        height: 44px;
      }
    }
    .ns-ma__aviso svg {
      color: var(--ns-warning);
    }
    .ns-ma__principal {
      color: var(--ns-brand);
      font-weight: 700;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MenuAlimentoComponent {
  readonly alimento = input.required<AlimentoResponse>();
  /** Eliminando este alimento: el botón se desactiva. */
  readonly ocupado = input(false, { transform: booleanAttribute });

  readonly ver = output<void>();
  readonly editar = output<void>();
  readonly revisar = output<void>();
  readonly eliminar = output<void>();

  protected readonly posicion: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 6 },
    { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -6 },
  ];
}
