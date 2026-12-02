// Portada ilustrada de una receta sin foto: qué ingredientes se ven y en qué tono. Función pura y
// determinista: la misma receta siempre tiene la misma portada.

/** Grupo del ingrediente principal: fija el color de la portada (los colores de datos del sistema). */
export type GrupoPortada = 'proteina' | 'hidratos' | 'verdura' | 'lacteo' | 'fruta' | 'otro';

export interface PortadaReceta {
  /** Icono de Lucide del ingrediente principal. */
  principal: string;
  /** Hasta dos ingredientes más que se ven alrededor del plato. */
  secundarios: string[];
  grupo: GrupoPortada;
  /** 0–3: variación de la composición (giro del patrón y posición de los secundarios). */
  variante: number;
}

/** Palabra clave (sin tildes, en minúscula) → icono y grupo. El orden importa: la primera gana. */
const INGREDIENTES: readonly [RegExp, string, GrupoPortada][] = [
  [/hamburguesa/, 'hamburger', 'proteina'],
  [/pollo|pavo|pechuga|contramuslo/, 'drumstick', 'proteina'],
  [/ternera|cerdo|lomo|cordero|chuleta|carne|solomillo|filete/, 'beef', 'proteina'],
  [/gamba|langostino|marisco|mejillon|calamar|sepia|pulpo/, 'shrimp', 'proteina'],
  [/salmon|merluza|atun|pescado|bacalao|sardina|dorada|lubina|caballa/, 'fish', 'proteina'],
  [/huevo|claras?\b|tortilla/, 'egg-fried', 'proteina'],
  [/tofu|soja|tempeh|seitan/, 'sprout', 'proteina'],
  [/lentejas|garbanzos|alubias|judias|hummus|legumbre/, 'bean', 'hidratos'],
  [/pizza/, 'pizza', 'hidratos'],
  [/pan\b|tostada|bocadillo|sandwich|wrap/, 'sandwich', 'hidratos'],
  [
    /arroz|quinoa|cuscus|avena|gachas|granola|tortitas|espaguetis|pasta|macarrones|fideos|patata|boniato/,
    'wheat',
    'hidratos',
  ],
  // «crema» solo como plato (crema de verduras), no «crema de cacahuete» ni «crema de cacao».
  [/sopa|crema(?! de (cacahuete|cacao|avellana))|caldo|estofad|guiso|potaje/, 'soup', 'verdura'],
  [/ensalada|verdura|brocoli|espinaca|esparrago|calabacin|pimiento|lechuga|tomate|pepino/, 'salad', 'verdura'],
  [/zanahoria|crudites/, 'carrot', 'verdura'],
  [/batido|smoothie/, 'cup-soda', 'lacteo'],
  [/yogur|skyr|leche|queso|kefir|requeson/, 'milk', 'lacteo'],
  [/platano/, 'banana', 'fruta'],
  [/frutos rojos|fresa|arandano|cereza|frambuesa/, 'cherry', 'fruta'],
  [/naranja|limon|pomelo|mandarina/, 'citrus', 'fruta'],
  [/manzana|\bperas?\b|fruta|melocoton/, 'apple', 'fruta'],
  [/nueces|almendra|cacahuete|frutos secos|anacardo|pistacho/, 'nut', 'otro'],
  [/tarta|bizcocho|postre|brownie|muffin/, 'cake-slice', 'otro'],
  [/galleta/, 'cookie', 'otro'],
  [/cafe/, 'coffee', 'otro'],
];

/** Si el nombre no dice nada, la categoría (también de TheMealDB, en inglés). */
const CATEGORIAS: readonly [RegExp, string, GrupoPortada][] = [
  [/chicken|pollo|ave/, 'drumstick', 'proteina'],
  [/beef|pork|lamb|goat|carne/, 'beef', 'proteina'],
  [/seafood|pescado|marisco/, 'fish', 'proteina'],
  [/pasta|cereal/, 'wheat', 'hidratos'],
  [/vegan|vegetarian|vegana|vegetariana|verdura/, 'salad', 'verdura'],
  [/breakfast|desayuno/, 'egg-fried', 'proteina'],
  [/dessert|postre/, 'cake-slice', 'otro'],
  [/side|starter|entrante|acompan/, 'salad', 'verdura'],
];

const normalizar = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Hash estable de un texto (para la variante): el mismo nombre, la misma composición. */
function hash(texto: string): number {
  let h = 0;
  for (let i = 0; i < texto.length; i++) h = (h * 31 + texto.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * Portada de una receta a partir de su nombre (y, si no basta, su categoría): el ingrediente
 * principal es el primero que aparece en el nombre; los secundarios, los siguientes distintos.
 */
export function portadaReceta(nombre: string, categoria?: string | null): PortadaReceta {
  const texto = normalizar(nombre);
  const encontrados = INGREDIENTES.map(([patron, icono, grupo]) => ({ icono, grupo, pos: texto.search(patron) }))
    .filter((e) => e.pos >= 0)
    .sort((a, b) => a.pos - b.pos);
  const iconos = [...new Map(encontrados.map((e) => [e.icono, e])).values()];
  const variante = hash(texto) % 4;

  if (iconos.length) {
    return {
      principal: iconos[0].icono,
      secundarios: iconos.slice(1, 3).map((e) => e.icono),
      grupo: iconos[0].grupo,
      variante,
    };
  }
  const deCategoria = categoria ? CATEGORIAS.find(([patron]) => patron.test(normalizar(categoria))) : undefined;
  return deCategoria
    ? { principal: deCategoria[1], secundarios: [], grupo: deCategoria[2], variante }
    : { principal: 'chef-hat', secundarios: [], grupo: 'otro', variante };
}
