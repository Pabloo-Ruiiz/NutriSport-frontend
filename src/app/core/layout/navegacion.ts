/**
 * Navegación de la aplicación (DESIGN.md §6.2 y §6.4). Una sola fuente para la barra lateral, la
 * cabecera (acceso rápido y menús de móvil) y la barra inferior.
 *
 * Un elemento nuevo se añade junto con su ruta y, si su icono aún no está, en shared/design/iconos.ts.
 */

export interface ElementoNav {
  etiqueta: string;
  ruta: string;
  /** Nombre del icono de Lucide (registrado en shared/design/iconos.ts). */
  icono: string;
  /** true: solo está activo con la ruta exacta (no con sus hijas). */
  exacta?: boolean;
  /** Parámetros de la URL (p. ej. { crear: '1' } para abrir el formulario al llegar). */
  query?: Record<string, string>;
  /** Texto breve bajo la etiqueta (hojas de opciones en móvil). */
  descripcion?: string;
  /** Accesos que cuelgan de este (p. ej. Lista de la compra bajo Planificador). */
  hijos?: ElementoNav[];
}

export interface GrupoNav {
  titulo: string;
  elementos: ElementoNav[];
  /** Solo se muestra a quien tiene el rol ADMIN. */
  soloAdmin?: boolean;
}

export const INICIO: ElementoNav = { etiqueta: 'Inicio', ruta: '/inicio', icono: 'house' };
export const COMIDAS: ElementoNav = { etiqueta: 'Comidas', ruta: '/comidas', icono: 'utensils' };
export const MIS_ALIMENTOS: ElementoNav = { etiqueta: 'Mis alimentos', ruta: '/mis-alimentos', icono: 'apple' };
export const PRODUCTOS: ElementoNav = { etiqueta: 'Buscar producto', ruta: '/productos', icono: 'search' };
export const ACTIVIDAD: ElementoNav = { etiqueta: 'Entrenamientos', ruta: '/actividad', icono: 'dumbbell' };
export const MI_PERFIL: ElementoNav = { etiqueta: 'Perfil', ruta: '/perfil', icono: 'user' };
export const CONFIGURACION: ElementoNav = { etiqueta: 'Configuración', ruta: '/configuracion', icono: 'settings' };
export const RECETAS: ElementoNav = { etiqueta: 'Recetas', ruta: '/recetas', icono: 'chef-hat' };
export const COMPRA: ElementoNav = { etiqueta: 'Lista de compra', ruta: '/compra', icono: 'shopping-basket' };
/** La Lista de compra se abre desde la página del Planificador (y desde «+» en móvil). */
export const PLANIFICADOR: ElementoNav = { etiqueta: 'Planificador', ruta: '/planificador', icono: 'calendar' };
export const ESTADISTICAS: ElementoNav = { etiqueta: 'Estadísticas', ruta: '/estadisticas', icono: 'chart-column' };
export const ASISTENTE: ElementoNav = { etiqueta: 'Asistente IA', ruta: '/asistente', icono: 'sparkles' };
export const CREAR_ALIMENTO: ElementoNav = {
  etiqueta: 'Crear alimento',
  ruta: '/mis-alimentos',
  icono: 'plus',
  query: { crear: '1' },
};
/** Página de inicio de quien tiene el rol ADMIN. */
export const RUTA_INICIO_ADMIN = '/admin/inicio';

// ---- Administración (rol ADMIN): navegación propia, sin los apartados de nutrición y deporte

export const INICIO_ADMIN: ElementoNav = { etiqueta: 'Inicio', ruta: RUTA_INICIO_ADMIN, icono: 'layout-dashboard' };
export const USUARIOS_ADMIN: ElementoNav = { etiqueta: 'Usuarios', ruta: '/admin/usuarios', icono: 'users' };
export const CATALOGO_ADMIN: ElementoNav = { etiqueta: 'Catálogo', ruta: '/admin/catalogo', icono: 'library' };
export const INGREDIENTES_ADMIN: ElementoNav = {
  etiqueta: 'Ingredientes',
  ruta: '/admin/ingredientes',
  icono: 'list',
};
export const PERFIL_ADMIN: ElementoNav = { etiqueta: 'Perfil', ruta: '/admin/perfil', icono: 'user' };

/** Barra lateral del administrador (ordenador y tableta). */
export const NAVEGACION_ADMIN: readonly GrupoNav[] = [
  { titulo: 'Principal', elementos: [INICIO_ADMIN] },
  { titulo: 'Administración', soloAdmin: true, elementos: [USUARIOS_ADMIN, CATALOGO_ADMIN] },
  { titulo: 'Inteligencia', elementos: [ASISTENTE] },
];

/** Móvil (administrador): barra inferior con cuatro accesos iguales. */
export const BARRA_INFERIOR_ADMIN: readonly ElementoNav[] = [
  INICIO_ADMIN,
  USUARIOS_ADMIN,
  CATALOGO_ADMIN,
  PERFIL_ADMIN,
];

/** Grupos de la barra lateral (ordenador y tableta), en orden. */
export const NAVEGACION: readonly GrupoNav[] = [
  { titulo: 'Principal', elementos: [INICIO, COMIDAS, MIS_ALIMENTOS, PLANIFICADOR, RECETAS] },
  // Estadísticas se abre desde la página de Entrenamientos.
  // En la barra lateral se llama «Actividad»; en la hoja de «Actividad» del móvil, «Entrenamientos».
  { titulo: 'Rendimiento', elementos: [{ ...ACTIVIDAD, etiqueta: 'Actividad' }] },
  { titulo: 'Inteligencia', elementos: [ASISTENTE] },
];

/**
 * Grupos de la barra lateral. Quien tiene el rol ADMIN ve solo la navegación de administración
 * (NAVEGACION_ADMIN); el resto, la del deportista sin los grupos `soloAdmin`.
 */
export function gruposVisibles(esAdmin: boolean, grupos: readonly GrupoNav[] = NAVEGACION): GrupoNav[] {
  if (esAdmin) return [...NAVEGACION_ADMIN];
  return grupos.filter((grupo) => !grupo.soloAdmin);
}

export interface AccionRegistro extends ElementoNav {
  descripcion: string;
}

/**
 * Acceso rápido: botón de la cabecera en ordenador y botón verde central de la barra inferior en
 * móvil.
 */
export const ACCIONES_REGISTRO: readonly AccionRegistro[] = [
  {
    etiqueta: 'Foto del plato',
    descripcion: 'La IA estima los alimentos y las cantidades',
    ruta: '/comidas/foto',
    icono: 'camera',
  },
  {
    etiqueta: 'Escanear código',
    descripcion: 'Lee el código de barras del envase',
    ruta: '/escaner',
    icono: 'scan-barcode',
  },
];

/** Móvil, cabecera: el botón «+» (planificar y crear). La Lista de compra se abre desde el Planificador. */
export const MOVIL_MAS: readonly ElementoNav[] = [PLANIFICADOR, CREAR_ALIMENTO];

/** Móvil, cabecera: enlaces directos a izquierda (tras el «+») y derecha del logotipo. */
export const MOVIL_CABECERA = { izquierda: [RECETAS], derecha: [ASISTENTE] } as const;

/** Móvil, «Actividad» de la barra inferior: abre Entrenamientos y Estadísticas. */
export const MOVIL_ACTIVIDAD: ElementoNav = {
  etiqueta: 'Actividad',
  ruta: '/actividad',
  icono: 'activity',
  hijos: [
    { ...ACTIVIDAD, descripcion: 'Registra y revisa tus sesiones' },
    { ...ESTADISTICAS, descripcion: 'Tu progreso, tendencias y adherencia' },
  ],
};

/**
 * Barra inferior fija en móvil (DESIGN.md §6.4): Inicio · Comidas · [acceso rápido] · Actividad ·
 * Perfil.
 */
export const BARRA_INFERIOR: { izquierda: ElementoNav[]; derecha: ElementoNav[] } = {
  izquierda: [INICIO, COMIDAS],
  derecha: [MOVIL_ACTIVIDAD, MI_PERFIL],
};

/** Si la URL actual está dentro de alguno de los elementos (para marcar como activo un menú). */
export function rutaDentroDe(url: string, elementos: readonly ElementoNav[]): boolean {
  const ruta = url.split(/[?#]/)[0];
  return elementos.some((e) => ruta === e.ruta || ruta.startsWith(e.ruta + '/'));
}

/** Iniciales para el avatar: "Álex Romero" → "ÁR"; "ana" → "A". */
export function iniciales(nombre: string | null | undefined): string {
  const partes = (nombre ?? '').trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  const primera = partes[0][0];
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';
  return (primera + ultima).toLocaleUpperCase('es-ES');
}
