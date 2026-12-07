// Utilidades de la pantalla de alimentos (administración): los filtros del panel «Filtros» y el
// formato de las cifras de cada alimento.
import type { AlimentoResponse, FuenteAlimento, Visibilidad } from '@core/models';
import { ETIQUETAS_FUENTE_ALIMENTO } from '@core/models/etiquetas';
import { formatearNumero } from '@shared/pipes/formato';

/** Los filtros del panel (el texto de búsqueda va aparte, en la barra). null = sin filtro. */
export interface FiltrosAlimentos {
  fuente: FuenteAlimento | null;
  revisados: boolean | null;
  visibilidad: Visibilidad | null;
  activo: boolean | null;
}

export const SIN_FILTROS: FiltrosAlimentos = { fuente: null, revisados: null, visibilidad: null, activo: null };

export interface OpcionFiltro<T> {
  valor: T | null;
  etiqueta: string;
  icono?: string;
}

export interface GrupoFiltro<K extends keyof FiltrosAlimentos = keyof FiltrosAlimentos> {
  clave: K;
  titulo: string;
  ayuda: string;
  icono: string;
  opciones: OpcionFiltro<FiltrosAlimentos[K]>[];
}

/**
 * Los grupos del panel, en este orden: Origen · Alérgenos · Estado · Visibilidad. La primera opción de
 * cada uno es «sin filtro» y ocupa toda la fila; las demás van en dos columnas iguales.
 * GET /admin/alimentos no filtra por categoría ni por validación, así que no hay grupo para ellas.
 */
export const GRUPOS_FILTRO: readonly GrupoFiltro[] = [
  {
    clave: 'fuente',
    titulo: 'Origen',
    ayuda: 'De dónde salen los datos nutricionales',
    icono: 'database',
    opciones: [
      { valor: null, etiqueta: 'Todos' },
      ...(Object.keys(ETIQUETAS_FUENTE_ALIMENTO) as FuenteAlimento[]).map((valor) => ({
        valor,
        etiqueta: ETIQUETAS_FUENTE_ALIMENTO[valor],
      })),
    ],
  },
  {
    clave: 'revisados',
    titulo: 'Alérgenos',
    ayuda: 'Revisión de alérgenos por un administrador',
    icono: 'shield-check',
    opciones: [
      { valor: null, etiqueta: 'Todos' },
      { valor: true, etiqueta: 'Revisados', icono: 'circle-check' },
      { valor: false, etiqueta: 'Pendientes', icono: 'triangle-exclamation-point' },
    ],
  },
  {
    clave: 'activo',
    titulo: 'Estado',
    ayuda: 'Los desactivados no salen en las búsquedas',
    icono: 'circle-dot',
    opciones: [
      { valor: null, etiqueta: 'Todos' },
      { valor: true, etiqueta: 'Activos', icono: 'circle-check' },
      { valor: false, etiqueta: 'Desactivados', icono: 'eye-off' },
    ],
  },
  {
    clave: 'visibilidad',
    titulo: 'Visibilidad',
    ayuda: 'Catálogo público o alimentos privados de usuarios',
    icono: 'eye',
    opciones: [
      { valor: null, etiqueta: 'Todas' },
      { valor: 'PUBLICO', etiqueta: 'Públicos', icono: 'users' },
      { valor: 'PRIVADO', etiqueta: 'Privados', icono: 'lock' },
    ],
  },
] as GrupoFiltro[];

/** Cuántos filtros del panel tienen valor. */
export function contarFiltros(f: FiltrosAlimentos): number {
  return (Object.keys(SIN_FILTROS) as (keyof FiltrosAlimentos)[]).filter((k) => f[k] !== null).length;
}

export interface ChipFiltro {
  clave: keyof FiltrosAlimentos;
  /** «Alérgenos: Pendientes». */
  etiqueta: string;
}

/** Un chip por filtro activo, en el orden del panel. */
export function chipsFiltros(f: FiltrosAlimentos): ChipFiltro[] {
  return GRUPOS_FILTRO.flatMap((g) => {
    const valor = f[g.clave];
    if (valor === null) return [];
    const opcion = g.opciones.find((o) => o.valor === valor);
    return opcion ? [{ clave: g.clave, etiqueta: `${g.titulo}: ${opcion.etiqueta}` }] : [];
  });
}

/** Unidad de las cifras: por 100 g o por 100 ml. */
export function unidad100(a: Pick<AlimentoResponse, 'unidadBase'>): string {
  return a.unidadBase === 'ML' ? '100 ml' : '100 g';
}

/** «13,5» con un decimal como mucho. */
export function cifra(valor: number | null | undefined): string {
  return valor === null || valor === undefined ? '—' : formatearNumero(valor, Number.isInteger(valor) ? 0 : 1);
}

/** Inicial del alimento para su casilla. */
export function inicial(nombre: string): string {
  return (nombre.trim()[0] ?? '?').toLocaleUpperCase('es-ES');
}

/** Alérgenos declarados (contiene + trazas). */
export function totalAlergenos(a: Pick<AlimentoResponse, 'alergenosContiene' | 'alergenosTrazas'>): number {
  return a.alergenosContiene.length + a.alergenosTrazas.length;
}

/** Código de barras (EAN/UPC, 8–14 dígitos) guardado como referencia externa; null si no lo es. */
export function codigoBarras(a: Pick<AlimentoResponse, 'referenciaExterna'>): string | null {
  const ref = a.referenciaExterna?.trim() ?? '';
  return /^\d{8,14}$/.test(ref) ? ref : null;
}
