import {
  ACCIONES_REGISTRO,
  BARRA_INFERIOR,
  MOVIL_MAS,
  NAVEGACION,
  gruposVisibles,
  iniciales,
  rutaDentroDe,
} from './navegacion';

const rutas = (grupos: { elementos: { ruta: string; hijos?: { ruta: string }[] }[] }[]) =>
  grupos.flatMap((g) => g.elementos.flatMap((e) => [e.ruta, ...(e.hijos ?? []).map((h) => h.ruta)]));

describe('navegacion', () => {
  it('los grupos de la barra lateral, en el orden de DESIGN.md §6.2', () => {
    expect(NAVEGACION.map((g) => g.titulo)).toEqual(['Principal', 'Rendimiento', 'Inteligencia', 'Administración']);
    expect(rutas([...NAVEGACION])).toEqual([
      '/inicio',
      '/comidas',
      '/mis-alimentos',
      '/planificador',
      '/recetas',
      '/actividad',
      '/asistente',
      '/admin/usuarios',
      '/admin/catalogo',
      '/admin/ingredientes',
    ]);
  });

  it('gruposVisibles oculta Administración a quien no es ADMIN', () => {
    expect(gruposVisibles(false).map((g) => g.titulo)).toEqual(['Principal', 'Rendimiento', 'Inteligencia']);
    expect(gruposVisibles(true).map((g) => g.titulo)).toContain('Administración');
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
