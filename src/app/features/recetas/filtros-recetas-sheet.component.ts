import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { TipoComida } from '@core/models';
import { ETIQUETAS_TIPO_COMIDA, ICONOS_TIPO_COMIDA, ORDEN_TIPOS_COMIDA } from '@core/models/etiquetas';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import type { NsOpcion } from '@shared/ui/form/control-valor';
import { NsPanelMarcaComponent } from '@shared/ui/overlay/panel-marca.component';
import {
  FILTROS_AVANZADOS_VACIOS,
  LIMITES_KCAL,
  LIMITES_PROTEINA,
  MAX_TEXTO_RECETAS,
  leerNumero,
  leerTexto,
  type FiltrosAvanzadosRecetas,
} from './recetas-url';

/** Todo lo que se filtra desde el panel (la búsqueda por nombre queda fuera, en la página). */
export interface FiltrosPanelRecetas extends FiltrosAvanzadosRecetas {
  categoria: string | null;
}

export interface DatosFiltrosRecetas {
  filtros: FiltrosPanelRecetas;
  /** Categorías de receta (GET /categorias?tipo=RECETA), sin «Todas». */
  categorias: NsOpcion<string>[];
}

/** Filtros del panel activos (la categoría cuenta como uno más). */
export function contarFiltrosPanel(f: FiltrosPanelRecetas): number {
  return (
    (f.categoria ? 1 : 0) +
    (f.ingrediente ? 1 : 0) +
    (f.area ? 1 : 0) +
    (f.origen !== 'todas' ? 1 : 0) +
    (f.franja ? 1 : 0) +
    (f.maxKcal !== null ? 1 : 0) +
    (f.minProteina !== null ? 1 : 0)
  );
}

export const FILTROS_PANEL_VACIOS: FiltrosPanelRecetas = { ...FILTROS_AVANZADOS_VACIOS, categoria: null };

/**
 * Panel «Filtros» de Recetas (DESIGN.md «Recetas»), como el de Comidas: diálogo centrado de 720 px
 * en ordenador y bottom sheet en móvil, sobre ns-panel-marca. Categoría, ingrediente principal,
 * cocina, origen, franja, kcal máximas y proteína mínima por ración. Los cambios se guardan en un
 * borrador y se aplican con «Aplicar filtros», que cierra con los filtros nuevos.
 */
@Component({
  selector: 'app-filtros-recetas-sheet',
  imports: [LucideDynamicIcon, NsButtonComponent, NsPanelMarcaComponent],
  templateUrl: './filtros-recetas-sheet.component.html',
  styleUrl: './filtros-recetas-sheet.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FiltrosRecetasSheetComponent {
  protected readonly ref = inject<DialogRef<FiltrosPanelRecetas>>(DialogRef);
  private readonly datos = inject<DatosFiltrosRecetas>(DIALOG_DATA);

  protected readonly categorias = this.datos.categorias.map((c) => ({ ...c, icono: iconoCategoria(c.etiqueta) }));
  protected readonly borrador = signal<FiltrosPanelRecetas>({ ...this.datos.filtros });
  protected readonly cuenta = computed(() => contarFiltrosPanel(this.borrador()));
  protected readonly maxTexto = MAX_TEXTO_RECETAS;
  protected readonly kcal = LIMITES_KCAL;
  protected readonly proteina = LIMITES_PROTEINA;

  protected readonly origenes = [
    { valor: 'todas', etiqueta: 'Todas', icono: 'library' },
    { valor: 'propia', etiqueta: 'NutriSport', icono: 'shield-check' },
    { valor: 'themealdb', etiqueta: 'TheMealDB', icono: 'utensils' },
  ] as const;
  protected readonly franjas = ORDEN_TIPOS_COMIDA.filter((t) => t !== 'OTRO').map((t) => ({
    valor: t,
    etiqueta: ETIQUETAS_TIPO_COMIDA[t],
    icono: ICONOS_TIPO_COMIDA[t],
  }));
  protected readonly atajosKcal = [400, 600, 800];
  protected readonly atajosProteina = [20, 30, 40];

  protected cambiar(cambios: Partial<FiltrosPanelRecetas>): void {
    this.borrador.update((f) => ({ ...f, ...cambios }));
  }

  protected alternarCategoria(id: string): void {
    this.cambiar({ categoria: this.borrador().categoria === id ? null : id });
  }

  protected alternarFranja(franja: TipoComida): void {
    this.cambiar({ franja: this.borrador().franja === franja ? null : franja });
  }

  protected texto(clave: 'ingrediente' | 'area', evento: Event): void {
    this.cambiar({ [clave]: leerTexto((evento.target as HTMLInputElement).value) });
  }

  protected numero(clave: 'maxKcal' | 'minProteina', evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    const valor = leerNumero(campo.value, clave === 'maxKcal' ? LIMITES_KCAL : LIMITES_PROTEINA);
    if (valor === null) campo.value = '';
    this.cambiar({ [clave]: valor });
  }

  protected atajo(clave: 'maxKcal' | 'minProteina', valor: number): void {
    this.cambiar({ [clave]: this.borrador()[clave] === valor ? null : valor });
  }

  protected limpiar(): void {
    this.borrador.set({ ...FILTROS_PANEL_VACIOS });
  }
}

/** Icono de cada categoría según su nombre (las categorías vienen del backend). */
const ICONOS_CATEGORIA: readonly [RegExp, string][] = [
  [/desayun/, 'coffee'],
  [/cena/, 'moon'],
  [/snack|merienda/, 'cookie'],
  [/pre.?entreno/, 'zap'],
  [/post.?entreno/, 'dumbbell'],
  [/pollo|ave/, 'drumstick'],
  [/ternera|cerdo|cordero|cabra|carne/, 'beef'],
  [/pescado|marisco/, 'fish'],
  [/vegana/, 'sprout'],
  [/vegetarian/, 'leaf'],
  [/pasta|arroz|cereal/, 'wheat'],
  [/entrante|ensalada/, 'salad'],
  [/acompa/, 'carrot'],
  [/postre|dulce/, 'cake-slice'],
  [/sopa|crema/, 'soup'],
  [/principal/, 'cooking-pot'],
];

function iconoCategoria(etiqueta: string): string {
  const t = etiqueta.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  return ICONOS_CATEGORIA.find(([re]) => re.test(t))?.[1] ?? 'utensils';
}
