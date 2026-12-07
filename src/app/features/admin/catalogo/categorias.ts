// Árbol de categorías (administración del catálogo).
import type { CategoriaResponse, TipoCategoria } from '@core/models';

export interface NodoCategoria {
  categoria: CategoriaResponse;
  hijos: NodoCategoria[];
  nivel: number;
}

export const TIPOS_CATEGORIA: readonly TipoCategoria[] = ['ALIMENTO', 'RECETA'];

export function leerTipoCategoria(valor: string | null | undefined): TipoCategoria {
  return valor === 'RECETA' ? 'RECETA' : 'ALIMENTO';
}

const ordenar = (lista: CategoriaResponse[]) =>
  [...lista].sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'));

/**
 * Árbol por `padreId`, cada nivel por `orden` y nombre. Las que apuntan a un padre que no está en
 * la lista van como raíces; los ciclos en los datos se cortan.
 */
export function arbolCategorias(categorias: readonly CategoriaResponse[]): NodoCategoria[] {
  const ids = new Set(categorias.map((c) => c.id));
  const hijas = new Map<string | null, CategoriaResponse[]>();
  for (const c of categorias) {
    const padre = c.padreId && ids.has(c.padreId) && c.padreId !== c.id ? c.padreId : null;
    hijas.set(padre, [...(hijas.get(padre) ?? []), c]);
  }
  const construir = (padre: string | null, nivel: number, vistos: ReadonlySet<string>): NodoCategoria[] =>
    ordenar(hijas.get(padre) ?? [])
      .filter((c) => !vistos.has(c.id))
      .map((categoria) => ({
        categoria,
        nivel,
        hijos: construir(categoria.id, nivel + 1, new Set([...vistos, categoria.id])),
      }));
  return construir(null, 0, new Set());
}

/** Ids de la categoría y de todas sus descendientes (no pueden ser su padre). */
export function conDescendientes(categorias: readonly CategoriaResponse[], id: string): Set<string> {
  const resultado = new Set([id]);
  let anadidas = true;
  while (anadidas) {
    anadidas = false;
    for (const c of categorias) {
      if (c.padreId && resultado.has(c.padreId) && !resultado.has(c.id)) {
        resultado.add(c.id);
        anadidas = true;
      }
    }
  }
  return resultado;
}

/** Icono representativo por el nombre de la categoría (primera coincidencia). */
const ICONOS_CATEGORIA: readonly (readonly [RegExp, string])[] = [
  [/citric|naranja|limon|mandarina|pomelo/, 'citrus'],
  [/platano|banana/, 'banana'],
  [/cereza|baya|frutos rojos/, 'cherry'],
  [/fruto seco|frutos secos|nuez|almendra/, 'nut'],
  [/fruta/, 'apple'],
  [/ensalada/, 'salad'],
  [/hoja|lechuga|espinaca/, 'leafy-green'],
  [/verdura|hortaliza|tuberculo|patata/, 'carrot'],
  [/marisco|crustaceo|gamba|molusco/, 'shrimp'],
  [/pescado|atun|salmon/, 'fish'],
  [/pollo|pavo|\bave/, 'drumstick'],
  [/carne|ternera|cerdo|embutido/, 'beef'],
  [/huevo/, 'egg'],
  [/lacteo|leche|queso|yogur/, 'milk'],
  [/legumbre|garbanzo|lenteja|alubia|soja/, 'bean'],
  [/semilla|brote|germinado/, 'sprout'],
  [/pizza/, 'pizza'],
  [/hamburguesa/, 'hamburger'],
  [/bocadillo|sandwich/, 'sandwich'],
  [/cereal|pan\b|panes|pasta|arroz|harina/, 'wheat'],
  [/aceite|grasa|salsa/, 'droplet'],
  [/cafe|infusion|te\b|desayuno/, 'coffee'],
  [/bebida|zumo|refresco/, 'cup-soda'],
  [/sopa|crema|caldo/, 'soup'],
  [/postre|dulce|bolleria|tarta/, 'cake-slice'],
  [/snack|galleta|aperitivo/, 'cookie'],
  [/congelad/, 'snowflake'],
  [/conserva|despensa|preparado/, 'package'],
  [/suplemento|proteina|deport/, 'dumbbell'],
  [/cena/, 'moon'],
  [/principal|comida|guiso|plato/, 'cooking-pot'],
  [/vegan|vegetal/, 'vegan'],
];

export function iconoCategoria(nombre: string, tipo: TipoCategoria): string {
  const clave = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return ICONOS_CATEGORIA.find(([patron]) => patron.test(clave))?.[1] ?? (tipo === 'RECETA' ? 'chef-hat' : 'tag');
}

/** Totales para la cabecera: principales (sin padre en la lista) y subcategorías. */
export function resumenCategorias(arbol: readonly NodoCategoria[]): {
  total: number;
  principales: number;
  subcategorias: number;
} {
  const contar = (nodos: readonly NodoCategoria[]): number => nodos.reduce((n, nodo) => n + 1 + contar(nodo.hijos), 0);
  const total = contar(arbol);
  return { total, principales: arbol.length, subcategorias: total - arbol.length };
}
