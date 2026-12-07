import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  input,
  numberAttribute,
  output,
  viewChild,
} from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { AlimentoResponse } from '@core/models';
import { ETIQUETAS_PREPARACION } from '@core/models/etiquetas';
import { NsSourceBadgeComponent } from '@shared/ui/data/source-badge.component';
import { cifra, codigoBarras, inicial, totalAlergenos, unidad100 } from '../alimentos-admin';
import { MenuAlimentoComponent } from './menu-alimento.component';

/** Columna ordenable en el servidor (CAMPOS_ORDENABLES_CATALOGO). */
type CampoOrden = 'nombre';

/**
 * Tabla de alimentos (ordenador, desde 1280 px): Alimento (inicial, nombre, marca · categoría ·
 * preparación) · Código de barras · Nutrición por 100 g/ml (kcal y macros con su color de dato) ·
 * Origen (fuente y visibilidad) · Alérgenos (revisados en verde, pendientes en ámbar) · Estado ·
 * Acciones.
 *
 * Sin scroll horizontal: anchos fijos por columna y container queries. Acciones, de izquierda a
 * derecha: Ver ficha · Revisar alérgenos · Editar (principal, verde) · ⋯ (las mismas y, al final,
 * Eliminar en rojo con confirmación). Con la tabla estrecha, Ver y Alérgenos quedan solo en el ⋯
 * y «Editar» pasa a icono.
 *
 * Nombre se ordena en el servidor (asc → desc → sin orden), con aria-sort. Mientras carga, filas
 * esqueleto; al actualizar, la tabla se atenúa. `enfocar()` lleva el foco al marco (tras borrar una
 * fila).
 */
@Component({
  selector: 'app-tabla-alimentos',
  imports: [LucideDynamicIcon, NsSourceBadgeComponent, MenuAlimentoComponent],
  templateUrl: './tabla-alimentos.component.html',
  styleUrl: './tabla-alimentos.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TablaAlimentosComponent {
  readonly filas = input<readonly AlimentoResponse[]>([]);
  /** "campo,asc|desc" o null. */
  readonly orden = input<string | null>(null);
  /** Primera carga: filas esqueleto. */
  readonly cargando = input(false, { transform: booleanAttribute });
  /** Recarga con datos ya visibles: se atenúa. */
  readonly actualizando = input(false, { transform: booleanAttribute });
  readonly filasCarga = input(8, { transform: numberAttribute });
  /** Id del alimento que se está eliminando. */
  readonly eliminando = input<string | null>(null);

  readonly ordenar = output<string | null>();
  readonly ver = output<AlimentoResponse>();
  readonly editar = output<AlimentoResponse>();
  readonly revisar = output<AlimentoResponse>();
  readonly eliminar = output<AlimentoResponse>();

  private readonly marco = viewChild.required<ElementRef<HTMLElement>>('marco');

  protected readonly cifra = cifra;
  protected readonly inicial = inicial;
  protected readonly unidad100 = unidad100;
  protected readonly totalAlergenos = totalAlergenos;
  protected readonly codigoBarras = codigoBarras;
  protected readonly preparaciones = ETIQUETAS_PREPARACION;

  protected esqueleto(): number[] {
    return Array.from({ length: Math.min(this.filasCarga(), 10) }, (_, i) => i);
  }

  protected direccion(campo: CampoOrden): 'asc' | 'desc' | null {
    const [c, dir] = (this.orden() ?? '').split(',');
    return c === campo ? (dir === 'desc' ? 'desc' : 'asc') : null;
  }

  protected ariaSort(campo: CampoOrden): 'ascending' | 'descending' | 'none' {
    const dir = this.direccion(campo);
    return dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none';
  }

  /** asc → desc → sin orden. */
  protected alternar(campo: CampoOrden): void {
    const dir = this.direccion(campo);
    this.ordenar.emit(dir === null ? `${campo},asc` : dir === 'asc' ? `${campo},desc` : null);
  }

  enfocar(): void {
    this.marco().nativeElement.focus();
  }
}
