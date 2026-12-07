// Utilidades de la administración de recetas (docs/api/admin.md §5 y §8): límites y conversión
// entre el formulario y RecetaAdminRequest.
import type {
  CategoriaResponse,
  Dificultad,
  IngredienteRecetaAdminRequest,
  OrigenReceta,
  RecetaAdminRequest,
  RecetaResponse,
  RecetaResumenResponse,
  TipoComida,
} from '@core/models';
import type { OrigenFiltroReceta } from '@core/services/recetas.service';
import { ORDEN_TIPOS_COMIDA } from '@core/models/etiquetas';

export const MAX_NOMBRE_RECETA = 150;
export const MAX_DESCRIPCION_RECETA = 2000;
export const MIN_RACIONES_RECETA = 1;
export const MAX_RACIONES_RECETA = 20;
export const MIN_TIEMPO_RECETA = 1;
export const MAX_TIEMPO_RECETA = 600;
export const MAX_ETIQUETAS_RECETA = 10;
export const MAX_PASOS_RECETA = 30;
export const MIN_INGREDIENTES_RECETA = 1;
export const MAX_INGREDIENTES_RECETA = 40;
export const MAX_GRAMOS_INGREDIENTE = 5000;
export const MAX_MEDIDA_INGREDIENTE = 60;

/** Cómo se indica la cantidad de un ingrediente: en gramos o con una medida de texto ("2 cucharadas"). */
export type ModoCantidad = 'gramos' | 'medida';

/** Valor de una fila de ingrediente del formulario. */
export interface IngredienteForm {
  alimentoId: string | null;
  /** Solo para mostrarlo: no se envía. */
  alimentoNombre: string;
  modo: ModoCantidad;
  gramos: number | null;
  medida: string;
}

/** Valor del formulario completo (getRawValue). */
export interface RecetaForm {
  nombre: string;
  descripcion: string;
  categoriaId: string | null;
  raciones: number | null;
  tiempoPreparacionMin: number | null;
  dificultad: Dificultad | null;
  franjasAptas: TipoComida[];
  etiquetas: string[];
  pasos: string[];
  ingredientes: IngredienteForm[];
}

export function ingredienteVacio(): IngredienteForm {
  return { alimentoId: null, alimentoNombre: '', modo: 'gramos', gramos: null, medida: '' };
}

/** Franjas válidas, sin repetir y en el orden del día. */
export function franjasValidas(valores: readonly string[]): TipoComida[] {
  const set = new Set(valores);
  return ORDEN_TIPOS_COMIDA.filter((t) => set.has(t));
}

/**
 * Exactamente RecetaAdminRequest: textos recortados, opcionales solo si tienen valor, pasos vacíos
 * fuera y cada ingrediente con gramos o con medida (nunca los dos).
 */
export function aRecetaAdminRequest(v: RecetaForm): RecetaAdminRequest {
  const descripcion = v.descripcion.trim();
  const etiquetas = v.etiquetas.map((e) => e.trim()).filter(Boolean);
  const pasos = v.pasos.map((p) => p.trim()).filter(Boolean);
  const franjas = franjasValidas(v.franjasAptas);
  const ingredientes: IngredienteRecetaAdminRequest[] = v.ingredientes.map((i) =>
    i.modo === 'gramos'
      ? { alimentoId: i.alimentoId ?? '', gramos: Number(i.gramos) }
      : { alimentoId: i.alimentoId ?? '', medida: i.medida.trim() },
  );
  return {
    nombre: v.nombre.trim(),
    ...(descripcion ? { descripcion } : {}),
    categoriaId: v.categoriaId ?? '',
    raciones: Number(v.raciones),
    ...(v.tiempoPreparacionMin !== null && v.tiempoPreparacionMin !== undefined
      ? { tiempoPreparacionMin: Number(v.tiempoPreparacionMin) }
      : {}),
    ...(v.dificultad ? { dificultad: v.dificultad } : {}),
    ...(franjas.length ? { franjasAptas: franjas } : {}),
    ...(etiquetas.length ? { etiquetas } : {}),
    ...(pasos.length ? { pasos } : {}),
    ingredientes,
  };
}

/**
 * Valores del formulario a partir de una receta (para editarla). La respuesta trae el nombre de la
 * categoría, no su id: se busca entre las categorías de receta (sin coincidencia, queda vacía).
 */
export function desdeReceta(r: RecetaResponse, categorias: readonly CategoriaResponse[]): RecetaForm {
  const categoria = categorias.find((c) => c.nombre === r.categoria) ?? null;
  return {
    nombre: r.nombre,
    descripcion: r.descripcion ?? '',
    categoriaId: categoria?.id ?? null,
    raciones: r.raciones,
    tiempoPreparacionMin: r.tiempoPreparacionMin,
    dificultad: r.dificultad,
    franjasAptas: franjasValidas(r.franjasAptas),
    etiquetas: r.etiquetas.slice(0, MAX_ETIQUETAS_RECETA),
    pasos: [...r.instrucciones]
      .sort((a, b) => a.orden - b.orden)
      .map((p) => p.texto)
      .slice(0, MAX_PASOS_RECETA),
    ingredientes: r.ingredientes.slice(0, MAX_INGREDIENTES_RECETA).map((i) => {
      const medida = i.medidaOriginal?.trim() ?? '';
      return {
        alimentoId: i.alimentoId,
        alimentoNombre: i.nombre,
        modo: medida || i.gramos === null ? 'medida' : 'gramos',
        gramos: i.gramos,
        medida: medida.slice(0, MAX_MEDIDA_INGREDIENTE),
      } satisfies IngredienteForm;
    }),
  };
}

/** Mueve un elemento de `desde` a `hasta` (índices dentro del array); devuelve una copia. */
export function mover<T>(lista: readonly T[], desde: number, hasta: number): T[] {
  const copia = [...lista];
  if (desde < 0 || desde >= copia.length || hasta < 0 || hasta >= copia.length) return copia;
  const [elemento] = copia.splice(desde, 1);
  copia.splice(hasta, 0, elemento);
  return copia;
}

// ---- Listado de administración

/**
 * Estado de publicación tal como se puede saber (la API no devuelve `publicada`, Annex B):
 * - publicada: sale en GET /recetas con id (no devuelve las propias públicas sin publicar);
 * - sin-publicar / desconocido: recetas de esta sesión, según lo último enviado;
 * - sin-importar: de TheMealDB, aún sin id propio.
 */
export type EstadoPublicacion = 'publicada' | 'sin-publicar' | 'sin-importar' | 'desconocido';

/** Fila común de la tabla y de «Creadas en esta sesión». */
export interface FilaRecetaAdmin {
  clave: string;
  id: string | null;
  nombre: string;
  origen: OrigenReceta;
  categoria: string | null;
  area: string | null;
  imagenUrl: string | null;
  estadoNutricional: string | null;
  publicacion: EstadoPublicacion;
  /** Solo en las de la sesión. */
  sesion: 'creada' | 'editada' | null;
  /** Resumen original (las de la búsqueda), para importar las de TheMealDB. */
  resumen: RecetaResumenResponse | null;
}

export function filaDesdeResumen(r: RecetaResumenResponse, clave: string): FilaRecetaAdmin {
  return {
    clave,
    id: r.id,
    nombre: r.nombre,
    origen: r.origen,
    categoria: r.categoria,
    area: r.area,
    imagenUrl: r.imagenUrl,
    estadoNutricional: r.estadoNutricional,
    publicacion: r.id ? 'publicada' : 'sin-importar',
    sesion: null,
    resumen: r,
  };
}

export function filaDesdeSesion(
  r: RecetaResponse,
  accion: 'creada' | 'editada',
  publicada: boolean | null,
): FilaRecetaAdmin {
  return {
    clave: `sesion-${r.id}`,
    id: r.id,
    nombre: r.nombre,
    origen: r.origen,
    categoria: r.categoria,
    area: r.area,
    imagenUrl: r.imagenUrl,
    estadoNutricional: r.estadoNutricional,
    publicacion: publicada === true ? 'publicada' : publicada === false ? 'sin-publicar' : 'desconocido',
    sesion: accion,
    resumen: null,
  };
}

/** Acción de publicación concreta según el estado. */
export type AccionPublicacion = 'publicar' | 'despublicar' | 'importar' | 'gestionar';

export function accionPublicacion(estado: EstadoPublicacion): AccionPublicacion {
  switch (estado) {
    case 'publicada':
      return 'despublicar';
    case 'sin-publicar':
      return 'publicar';
    case 'sin-importar':
      return 'importar';
    default:
      return 'gestionar';
  }
}

/** Filtros del panel «Filtros» (los de GET /recetas que tienen sentido aquí). */
export interface FiltrosRecetasAdmin {
  origen: OrigenFiltroReceta;
  categoria: string | null;
  franja: TipoComida | null;
}

export const SIN_FILTROS_RECETAS: FiltrosRecetasAdmin = { origen: 'todas', categoria: null, franja: null };

export function contarFiltrosRecetas(f: FiltrosRecetasAdmin): number {
  return (f.origen !== 'todas' ? 1 : 0) + (f.categoria ? 1 : 0) + (f.franja ? 1 : 0);
}
