import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import type { Alergeno, AlimentoResponse } from '@core/models';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsPanelMarcaComponent } from '@shared/ui/overlay/panel-marca.component';
import { FichaAlimentoComponent } from './ficha-alimento.component';

export interface DatosFichaAlimento {
  alimento: AlimentoResponse;
  restringidos?: readonly Alergeno[];
  /** Muestra «Editar alimento» (solo los propios). */
  editable?: boolean;
}

/** Se cierra con 'editar' si se pulsa «Editar alimento»; sin valor al cerrar. */
export type ResultadoFichaAlimento = 'editar' | undefined;

/**
 * Ficha nutricional en un panel de marca (DESIGN.md «Mis alimentos» › «Ficha nutricional»): el
 * nombre en la cabecera y la ficha en cuatro bloques. Pie: «Cerrar» y «Editar alimento».
 *
 *   this.dialogos.open<FichaAlimentoDialogComponent, ResultadoFichaAlimento, DatosFichaAlimento>(
 *     FichaAlimentoDialogComponent, { titulo: 'Ficha nutricional', size: 'lg', data: { alimento } });
 */
@Component({
  selector: 'app-ficha-alimento-dialog',
  imports: [FichaAlimentoComponent, NsButtonComponent, NsPanelMarcaComponent],
  template: `
    <ns-panel-marca
      icono="apple"
      overline="Ficha nutricional"
      [titulo]="datos.alimento.nombre"
      [subtitulo]="subtitulo"
      etiquetaCerrar="Cerrar la ficha"
    >
      <app-ficha-alimento
        [alimento]="datos.alimento"
        [restringidos]="datos.restringidos ?? []"
        [nivelTitulo]="2"
        [mostrarNombre]="false"
      />

      <button nsPanelPie nsButton type="button" variant="secondary" (click)="ref.close()">Cerrar</button>
      @if (datos.editable !== false) {
        <button nsPanelPie nsButton type="button" icon="pencil" (click)="ref.close('editar')">Editar alimento</button>
      }
    </ns-panel-marca>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 0;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaAlimentoDialogComponent {
  protected readonly ref = inject<DialogRef<ResultadoFichaAlimento>>(DialogRef);
  protected readonly datos = inject<DatosFichaAlimento>(DIALOG_DATA);
  protected readonly subtitulo =
    [this.datos.alimento.marca, this.datos.alimento.categoriaNombre].filter(Boolean).join(' · ') || null;
}
