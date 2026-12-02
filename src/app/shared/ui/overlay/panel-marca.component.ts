import { DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input, output } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import { idUnico } from '../form/control-campo';
import { NS_DIALOG_CONTEXTO } from './dialog.service';

/**
 * Estructura de marca para los diálogos de detalle (DESIGN.md «Paneles de marca»): superficie
 * oscura verdosa con el isotipo de marca de agua, cabecera y pie fijos y cuerpo con scroll verde.
 * En móvil (bottom sheet de NsDialogService) añade el asa y el margen del safe-area.
 *
 *   <ns-panel-marca icono="utensils" overline="Detalle de la comida" titulo="Desayuno" subtitulo="Hoy · 08:30">
 *     …contenido…
 *     <button nsPanelPie nsButton variant="secondary">Duplicar</button>
 *     <button nsPanelPie nsButton>Editar</button>
 *   </ns-panel-marca>
 *
 * - El título es el nombre accesible del diálogo (aria-labelledby que pone NsDialogService).
 * - `[nsPanelEstado]` va a la izquierda del pie (en móvil, en su propia fila).
 * - La «×» cierra el diálogo; con `cierreManual`, solo emite `cerrar` y decide quien lo usa.
 */
@Component({
  selector: 'ns-panel-marca',
  imports: [LucideDynamicIcon],
  template: `
    <img class="ns-pm__marca-agua" src="marca/logo-watermark.svg" alt="" aria-hidden="true" />
    @if (sheet) {
      <span class="ns-pm__asa" aria-hidden="true"></span>
    }

    <header class="ns-pm__cabecera">
      @if (icono()) {
        <span class="ns-pm__icono" aria-hidden="true"><svg [lucideIcon]="icono()!" [size]="22"></svg></span>
      }
      <div class="ns-pm__titulos">
        @if (overline()) {
          <p class="ns-pm__overline">{{ overline() }}</p>
        }
        <h2 class="ns-pm__titulo" [id]="idTitulo">{{ tituloVisible() }}</h2>
        @if (subtitulo()) {
          <p class="ns-pm__subtitulo">{{ subtitulo() }}</p>
        }
        <ng-content select="[nsPanelCabecera]" />
      </div>
      <button
        type="button"
        class="ns-pm__cerrar"
        [attr.aria-label]="etiquetaCerrar()"
        [disabled]="cierreDeshabilitado()"
        (click)="alCerrar()"
      >
        <svg lucideIcon="x" [size]="20" aria-hidden="true"></svg>
      </button>
    </header>

    <div class="ns-pm__cuerpo"><ng-content /></div>

    <footer class="ns-pm__pie">
      <div class="ns-pm__estado"><ng-content select="[nsPanelEstado]" /></div>
      <ng-content select="[nsPanelPie]" />
    </footer>
  `,
  styleUrl: './panel-marca.component.scss',
  host: {
    class: 'ns-pm',
    '[class.ns-pm--sheet]': 'sheet',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NsPanelMarcaComponent {
  readonly icono = input<string>();
  readonly overline = input<string>();
  /** Título visible; si no se da, el de NsDialogService.open(…, { titulo }). */
  readonly titulo = input<string>();
  readonly subtitulo = input<string | null>();
  readonly etiquetaCerrar = input('Cerrar');
  readonly cierreManual = input(false, { transform: booleanAttribute });
  readonly cierreDeshabilitado = input(false, { transform: booleanAttribute });
  readonly cerrar = output<void>();

  private readonly dialogRef = inject(DialogRef, { optional: true });
  private readonly contexto = inject(NS_DIALOG_CONTEXTO, { optional: true });

  protected readonly sheet = this.contexto?.sheet ?? false;
  protected readonly idTitulo = this.contexto?.idTitulo ?? idUnico('ns-panel-titulo');
  protected readonly tituloVisible = computed(() => this.titulo() ?? this.contexto?.titulo ?? '');

  protected alCerrar(): void {
    this.cerrar.emit();
    if (!this.cierreManual()) this.dialogRef?.close();
  }
}
