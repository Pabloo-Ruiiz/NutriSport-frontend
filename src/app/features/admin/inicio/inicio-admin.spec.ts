import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideLucideIcons } from '@lucide/angular';
import { of, throwError } from 'rxjs';

import type { Pagina, UsuarioAdminResponse } from '@core/models';
import { AdminCatalogoService } from '@core/services/admin/admin-catalogo.service';
import { AdminRecetasService } from '@core/services/admin/admin-recetas.service';
import { AdminUsuariosService, type FiltroUsuariosAdmin } from '@core/services/admin/admin-usuarios.service';
import { AuthService } from '@core/services/auth.service';
import { RecetasService } from '@core/services/recetas.service';
import { hoyLocal, sumarDias } from '@core/util/fechas';
import { ICONOS_APP } from '@shared/design/iconos';
import { InicioAdminComponent, saludo } from './inicio-admin.component';
import { diaLocal, porcentaje, resumirUsuarios } from './inicio-admin';

const HOY = '2026-12-02';

/** ISO con zona al mediodía local del día indicado. */
const iso = (dia: string) => new Date(`${dia}T12:00:00`).toISOString();

function usuario(id: string, cambios: Partial<UsuarioAdminResponse> = {}): UsuarioAdminResponse {
  return {
    id,
    nombre: `Usuario ${id}`,
    email: `${id}@correo.com`,
    roles: ['DEPORTISTA'],
    estado: 'ACTIVO',
    emailVerificado: true,
    ultimoAcceso: null,
    creadoEn: iso(HOY),
    ...cambios,
  };
}

const pagina = <T>(content: T[], totalElements = content.length): Pagina<T> => ({
  content,
  page: 0,
  size: content.length,
  totalElements,
  totalPages: 1,
});

describe('Cálculos del inicio del administrador', () => {
  it('diaLocal pasa una fecha ISO a su día local', () => {
    expect(diaLocal(iso('2026-11-30'))).toBe('2026-11-30');
    expect(diaLocal(null)).toBeNull();
    expect(diaLocal('no es fecha')).toBeNull();
  });

  it('resumirUsuarios: activas en 7 días (solo ACTIVO), verificadas, administradores y altas', () => {
    const r = resumirUsuarios(
      [
        usuario('a', { ultimoAcceso: iso(HOY), roles: ['ADMIN', 'DEPORTISTA'] }),
        usuario('b', { ultimoAcceso: iso('2026-11-26'), emailVerificado: false }),
        usuario('c', { ultimoAcceso: iso('2026-11-25'), creadoEn: iso('2026-11-01') }),
        usuario('d', { ultimoAcceso: iso(HOY), estado: 'BLOQUEADO' }),
      ],
      HOY,
    );
    expect(r).toEqual({ cuentas: 4, activas: 2, verificadas: 3, administradores: 1, altasSemana: 3 });
  });

  it('porcentaje y saludo', () => {
    expect(porcentaje(1, 3)).toBe(33);
    expect(porcentaje(5, 0)).toBe(0);
    expect(saludo(9)).toBe('Buenos días');
    expect(saludo(16)).toBe('Buenas tardes');
    expect(saludo(23)).toBe('Buenas noches');
  });
});

describe('InicioAdminComponent', () => {
  const hoy = hoyLocal();
  let usuarios: { buscar: ReturnType<typeof vi.fn>; foto: ReturnType<typeof vi.fn> };
  let catalogo: { alimentos: ReturnType<typeof vi.fn> };
  let recetasAdmin: { mapeos: ReturnType<typeof vi.fn> };
  let recetas: { buscar: ReturnType<typeof vi.fn> };

  const muestra = [
    usuario('ana', { nombre: 'Ana López', roles: ['ADMIN', 'DEPORTISTA'], ultimoAcceso: new Date().toISOString() }),
    usuario('luis', { creadoEn: new Date(`${sumarDias(hoy, -3)}T12:00:00`).toISOString(), emailVerificado: false }),
  ];

  beforeEach(() => {
    usuarios = {
      buscar: vi.fn((f: FiltroUsuariosAdmin) =>
        of(f.estado === 'BLOQUEADO' ? pagina([], 1) : f.size === 1 ? pagina([], 2) : pagina(muestra)),
      ),
      foto: vi.fn((id: string) => of(id === 'luis' ? 'data:image/jpeg;base64,LUIS' : null)),
    };
    catalogo = { alimentos: vi.fn((f: { revisados?: boolean }) => of(pagina([], f.revisados === false ? 4 : 120))) };
    recetasAdmin = { mapeos: vi.fn((f: { revisado?: boolean }) => of(pagina([], f.revisado === false ? 0 : 30))) };
    recetas = {
      buscar: vi.fn(() => of({ catalogo: pagina([], 45), themealdb: [], themealdbDisponible: true })),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideLucideIcons(...ICONOS_APP),
        { provide: AdminUsuariosService, useValue: usuarios },
        { provide: AdminCatalogoService, useValue: catalogo },
        { provide: AdminRecetasService, useValue: recetasAdmin },
        { provide: RecetasService, useValue: recetas },
        { provide: AuthService, useValue: { cuenta: () => ({ nombre: 'Ana López' }) } },
      ],
    });
  });

  async function crear(): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(InicioAdminComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const textos = (raiz: HTMLElement, selector: string) =>
    [...raiz.querySelectorAll(selector)].map((e) => e.textContent?.replace(/\s+/g, ' ').trim());

  it('pide los totales reales (recetas en la página 1, sin TheMealDB) y las cuentas recientes', async () => {
    await crear();
    expect(usuarios.buscar).toHaveBeenCalledWith({ page: 0, size: 1 });
    expect(usuarios.buscar).toHaveBeenCalledWith({ estado: 'BLOQUEADO', page: 0, size: 1 });
    expect(usuarios.buscar).toHaveBeenCalledWith({ page: 0, size: 100 });
    expect(catalogo.alimentos).toHaveBeenCalledWith({ revisados: false, page: 0, size: 1 });
    expect(recetas.buscar).toHaveBeenCalledWith({ page: 1, size: 1 });
    expect(recetasAdmin.mapeos).toHaveBeenCalledWith({ revisado: false, page: 0, size: 1 });
  });

  it('saluda, resume lo pendiente y pinta los indicadores', async () => {
    const raiz = await crear();
    expect(raiz.querySelector('#ns-ia-saludo')?.textContent).toContain('Ana');
    expect(raiz.querySelector('.ns-pa-heroe__texto')?.textContent).toContain('4 revisiones pendientes');
    expect(raiz.querySelector('.ns-pa-heroe a[href^="/admin/catalogo/alimentos"]')?.textContent).toContain(
      'Revisar pendientes',
    );
    expect(textos(raiz, '.ns-ia-kpi__valor')).toEqual(['2', '1', '120', '45']);
    expect(textos(raiz, '.ns-ia-tarea__cifra')).toEqual(['4', '0', '1']);
    expect(raiz.querySelector('.ns-ia-tarea__progreso')?.textContent).toContain('100 % emparejados');
  });

  it('sin gráfica de altas; accesos, últimas altas y estado de las cuentas', async () => {
    const raiz = await crear();
    expect(raiz.querySelector('app-grafica-altas, .ns-ia-barras')).toBeNull();
    expect(textos(raiz, '.ns-ia-acceso__titulo')).toEqual(['Usuarios', 'Catálogo', 'Asistente IA']);
    expect(raiz.querySelector('app-accesos-admin a[href="/asistente"]')).not.toBeNull();
    expect(raiz.querySelector('.ns-ia-anillo__cifra')?.textContent?.trim()).toBe('50 %');
    expect(textos(raiz, '.ns-ia-alta__nombre')).toEqual(['Ana López', 'Usuario luis']);
    // Ana es ADMIN: el logotipo, sin pedir su foto; Luis, su foto del servidor.
    const fotos = [...raiz.querySelectorAll<HTMLImageElement>('.ns-ia-alta__avatar img')].map((i) =>
      i.getAttribute('src'),
    );
    expect(fotos).toEqual(['marca/logo-mark.svg', 'data:image/jpeg;base64,LUIS']);
    expect(usuarios.foto).toHaveBeenCalledTimes(1);
    expect(usuarios.foto).toHaveBeenCalledWith('luis');
  });

  it('si falla una petición, su cifra queda en «—» y el resto se muestra', async () => {
    recetas.buscar.mockReturnValue(throwError(() => new Error('500')));
    const raiz = await crear();
    expect(textos(raiz, '.ns-ia-kpi__valor')).toEqual(['2', '1', '120', '—']);
    expect(raiz.querySelector('.ns-ia-error')).toBeNull();
  });

  it('sin ninguna respuesta del servidor, error con «Reintentar» que vuelve a pedirlo todo', async () => {
    const error = () => throwError(() => new Error('sin conexión'));
    usuarios.buscar.mockImplementation(error);
    catalogo.alimentos.mockImplementation(error);
    recetasAdmin.mapeos.mockImplementation(error);
    recetas.buscar.mockImplementation(error);
    const raiz = await crear();
    expect(raiz.querySelector('.ns-ia-error')?.textContent).toContain('No se han podido cargar los datos');

    const llamadas = usuarios.buscar.mock.calls.length;
    (raiz.querySelector('.ns-ia-error button') as HTMLButtonElement).click();
    expect(usuarios.buscar.mock.calls.length).toBeGreaterThan(llamadas);
  });
});
