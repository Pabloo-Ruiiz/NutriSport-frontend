import {
  ACCIONES_REGISTRO,
  BARRA_INFERIOR,
  BARRA_INFERIOR_ADMIN,
  MOVIL_MAS,
  NAVEGACION,
  NAVEGACION_ADMIN,
  gruposVisibles,
  iniciales,
  rutaDentroDe,
} from './navegacion';

const rutas = (grupos: { elementos: { ruta: string; hijos?: { ruta: string }[] }[] }[]) =>
  grupos.flatMap((g) => g.elementos.flatMap((e) => [e.ruta, ...(e.hijos ?? []).map((h) => h.ruta)]));

describe('navegacion', () => {
  it('los grupos de la barra lateral, en el orden de DESIGN.md §6.2', () => {
    expect(NAVEGACION.map((g) => g.titulo)).toEqual(['Principal', 'Rendimiento', 'Inteligencia']);
    expect(rutas([...NAVEGACION])).toEqual([
      '/inicio',
      '/comidas',
      '/mis-alimentos',
      '/planificador',
      '/recetas',
      '/actividad',
      '/asistente',
    ]);
  });

  it('el administrador tiene su propia navegación, sin nutrición ni deporte', () => {
    expect(NAVEGACION_ADMIN.map((g) => g.titulo)).toEqual(['Principal', 'Administración', 'Inteligencia']);
    expect(rutas([...NAVEGACION_ADMIN])).toEqual(['/admin/inicio', '/admin/usuarios', '/admin/catalogo', '/asistente']);
    expect(BARRA_INFERIOR_ADMIN.map((e) => [e.etiqueta, e.ruta])).toEqual([
      ['Inicio', '/admin/inicio'],
      ['Usuarios', '/admin/usuarios'],
      ['Catálogo', '/admin/catalogo'],
      ['Perfil', '/admin/perfil'],
    ]);
  });

  it('gruposVisibles: la navegación del deportista o, al ADMIN, la de administración', () => {
    expect(gruposVisibles(false).map((g) => g.titulo)).toEqual(['Principal', 'Rendimiento', 'Inteligencia']);
    expect(gruposVisibles(true)).toEqual([...NAVEGACION_ADMIN]);
  });

  it('la barra inferior es Inicio · Comidas · [acceso rápido] · Actividad · Perfil', () => {
    expect(BARRA_INFERIOR.izquierda.map((e) => e.etiqueta)).toEqual(['Inicio', 'Comidas']);
    expect(BARRA_INFERIOR.derecha.map((e) => e.etiqueta)).toEqual(['Actividad', 'Perfil']);
    expect(BARRA_INFERIOR.derecha[0].hijos?.map((e) => e.ruta)).toEqual(['/actividad', '/estadisticas']);
    expect(ACCIONES_REGISTRO.map((a) => a.ruta)).toEqual(['/comidas/foto', '/escaner']);
    expect(MOVIL_MAS.map((e) => [e.ruta, e.query ?? null])).toEqual([
      ['/planificador', null],
      ['/mis-alimentos', { crear: '1' }],
    ]);
  });

  it('rutaDentroDe: la ruta o sus hijas, sin query ni fragmento', () => {
    const elementos = [{ etiqueta: 'A', ruta: '/actividad', icono: 'x' }];
    expect(rutaDentroDe('/actividad?semana=1', elementos)).toBe(true);
    expect(rutaDentroDe('/actividad/123', elementos)).toBe(true);
    expect(rutaDentroDe('/actividades', elementos)).toBe(false);
  });

  it('iniciales', () => {
    expect(iniciales('Álex Romero')).toBe('ÁR');
    expect(iniciales('  ana  ')).toBe('A');
    expect(iniciales('María José García López')).toBe('ML');
    expect(iniciales('')).toBe('?');
    expect(iniciales(null)).toBe('?');
  });
});
