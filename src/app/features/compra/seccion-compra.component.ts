import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { ProductoCompraResponse, SeccionCompraResponse } from '@core/models';
import { iconoSeccion } from './compra';
import { type EdicionProducto, ProductoCompraItemComponent } from './producto-compra-item.component';

let siguienteId = 0;

/**
 * Sección del supermercado (DESIGN.md «Lista de la compra»): cabecera colapsable con el icono de la
 * sección (check verde si está todo comprado), el nombre, una barra de progreso y el contador de
 * pendientes, y sus productos. Reenvía los eventos de los productos.
 */
@Component({
  selector: 'app-seccion-compra',
  imports: [LucideDynamicIcon, ProductoCompraItemComponent],
  template: `
    <h3 class="cabecera">
      <button
        type="button"
        class="cabecera__boton"
        [attr.aria-expanded]="abierta()"
        [attr.aria-controls]="idLista"
        (click)="abierta.set(!abierta())"
      >
        <span class="cabecera__icono" [class.cabecera__icono--hecho]="pendientes() === 0" aria-hidden="true">
          <svg [lucideIcon]="pendientes() === 0 ? 'circle-check' : icono()" [size]="18"></svg>
        </span>
        <span class="cabecera__textos">
          <span class="cabecera__nombre">{{ seccion().nombre }}</span>
          <span class="cabecera__barra" aria-hidden="true"><span [style.width.%]="porcentaje()"></span></span>
        </span>
        <span class="contador ns-tnum" [class.contador--hecho]="pendientes() === 0">
          {{
            pendientes() === 0 ? 'Todo comprado' : pendientes() + (pendientes() === 1 ? ' pendiente' : ' pendientes')
          }}
        </span>
        <svg
          class="cabecera__chevron"
          lucideIcon="chevron-down"
          [size]="20"
          [class.girado]="!abierta()"
          aria-hidden="true"
        ></svg>
      </button>
    </h3>
    <div class="productos" [id]="idLista" [hidden]="!abierta()" role="list">
      @for (p of seccion().productos; track p.id) {
        <app-producto-compra-item
          role="listitem"
          [producto]="p"
          [ocupado]="ocupados().has(p.id)"
          (marcar)="marcar.emit($event)"
          (editar)="editar.emit($event)"
          (quitar)="quitar.emit($event)"
        />
      }
    </div>
  `,
  styleUrl: './seccion-compra.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeccionCompraComponent {
  readonly seccion = input.required<SeccionCompraResponse>();
  /** Ids de los productos con una operación en curso. */
  readonly ocupados = input<ReadonlySet<string>>(new Set());

  readonly marcar = output<{ producto: ProductoCompraResponse; comprado: boolean }>();
  readonly editar = output<EdicionProducto>();
  readonly quitar = output<ProductoCompraResponse>();

  protected readonly idLista = `ns-seccion-${++siguienteId}`;
  protected readonly abierta = signal(true);
  protected readonly pendientes = computed(() => this.seccion().productos.filter((p) => !p.comprado).length);
  protected readonly icono = computed(() => iconoSeccion(this.seccion().nombre));
  /** % comprado de la sección (sobre lo que se ve). */
  protected readonly porcentaje = computed(() => {
    const total = this.seccion().productos.length;
    return total ? ((total - this.pendientes()) / total) * 100 : 0;
  });
}
