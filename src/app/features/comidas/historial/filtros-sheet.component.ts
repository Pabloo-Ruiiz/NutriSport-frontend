import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NS_DIALOG_CONTEXTO } from '@shared/ui/overlay/dialog.service';
import { FiltrosHistorialComponent } from './filtros-historial.component';
import { type FiltrosHistorial, contarFiltros, filtrosPorDefecto } from './historial-comidas.store';

/**
 * Panel «Filtros» del historial (DESIGN.md «Comidas»): el mismo componente en ordenador (diálogo
 * centrado de 720 px) y en móvil (bottom sheet). Cabecera y pie fijos, cuerpo con scroll:
 *
 * - Cabecera: título (nombre accesible del diálogo), número de filtros elegidos y cerrar.
 * - Pie: "Limpiar todo" (vuelve a los de por defecto; desactivado si ya lo están) y "Aplicar
 *   filtros" (CTA verde; desactivado mientras el rango de fechas no es válido).
 *
 * Los cambios no se aplican hasta pulsar "Aplicar filtros", que cierra con los filtros nuevos.
 */
@Component({
  selector: 'app-filtros-sheet',
  imports: [FiltrosHistorialComponent, LucideDynamicIcon, NsButtonComponent],
  template: `
    <section class="ns-fp" [class.ns-fp--sheet]="sheet">
      <img class="ns-fp__marca-agua" src="marca/logo-watermark.svg" alt="" aria-hidden="true" />
      @if (sheet) {
        <span class="ns-fp__asa" aria-hidden="true"></span>
      }

      <header class="ns-fp__cabecera">
        <span class="ns-fp__icono" aria-hidden="true"><svg lucideIcon="sliders-horizontal" [size]="20"></svg></span>
        <div class="ns-fp__titulos">
          <h2 class="ns-fp__titulo" [id]="idTitulo">
            Filtros
            @if (cuenta()) {
              <span class="ns-fp__contador ns-tnum" aria-hidden="true">{{ cuenta() }}</span>
            }
          </h2>
          <p class="ns-fp__subtitulo">{{ textoCuenta() }}</p>
        </div>
        <button type="button" class="ns-fp__cerrar" aria-label="Cerrar filtros" (click)="ref.close()">
          <svg lucideIcon="x" [size]="20" aria-hidden="true"></svg>
        </button>
      </header>

      <div class="ns-fp__cuerpo">
        <app-filtros-historial [valor]="borrador()" (cambio)="alCambiar($event)" />
      </div>

      <footer class="ns-fp__pie">
        <p class="ns-fp__aviso" [class.ns-fp__aviso--error]="!valido()" aria-live="polite">
          @if (!valido()) {
            <svg lucideIcon="triangle-exclamation-point" [size]="16" aria-hidden="true"></svg>
            Corrige las fechas para aplicar
          } @else {
            {{ textoCuenta() }}
          }
        </p>
        <button nsButton type="button" variant="secondary" [disabled]="porDefecto()" (click)="restablecer()">
          Limpiar todo
        </button>
        <button nsButton type="button" icon="check" [disabled]="!valido()" (click)="ref.close(borrador())">
          Aplicar filtros
        </button>
      </footer>
    </section>
  `,
  styleUrl: './filtros-sheet.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FiltrosSheetComponent {
  protected readonly ref = inject<DialogRef<FiltrosHistorial>>(DialogRef);
  private readonly contexto = inject(NS_DIALOG_CONTEXTO, { optional: true });

  /** Bottom sheet en móvil; el id del título es el aria-labelledby del diálogo. */
  protected readonly sheet = this.contexto?.sheet ?? false;
  protected readonly idTitulo = this.contexto?.idTitulo ?? 'ns-filtros-titulo';

  protected readonly borrador = signal(inject<FiltrosHistorial>(DIALOG_DATA));
  protected readonly valido = signal(true);

  protected readonly cuenta = computed(() => contarFiltros(this.borrador()));
  protected readonly textoCuenta = computed(() => {
    const n = this.cuenta();
    return n === 0 ? 'Sin filtros: últimos 30 días' : n === 1 ? '1 filtro seleccionado' : `${n} filtros seleccionados`;
  });
  /** Ya están los de por defecto (y el rango es válido): "Limpiar todo" no haría nada. */
  protected readonly porDefecto = computed(() => this.valido() && this.cuenta() === 0);

  protected alCambiar(filtros: FiltrosHistorial | null): void {
    this.valido.set(filtros !== null);
    if (filtros) this.borrador.set(filtros);
  }

  protected restablecer(): void {
    this.borrador.set(filtrosPorDefecto());
    this.valido.set(true);
  }
}
