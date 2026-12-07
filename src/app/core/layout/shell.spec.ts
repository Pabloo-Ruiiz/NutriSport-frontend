import { InteractivityChecker } from '@angular/cdk/a11y';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideLucideIcons } from '@lucide/angular';

import { ICONOS_APP } from '@shared/design/iconos';
import { NsConfirmService } from '@shared/ui/overlay/confirm.service';
import type { CuentaResponse } from '../models';
import { AuthService } from '../services/auth.service';
import { AdminLayoutComponent } from './admin-layout.component';
import { AuthLayoutComponent } from './auth-layout.component';
import { LayoutService } from './layout.service';
import { ShellComponent } from './shell.component';

@Component({ template: '<p>Página</p>' })
class Pagina {}

const CUENTA = {
  nombre: 'Álex Romero',
  email: 'alex@correo.com',
  roles: ['DEPORTISTA'],
} as Partial<CuentaResponse> as CuentaResponse;

class AuthServiceFalso {
  readonly cuenta = signal<CuentaResponse | null>(CUENTA);
  readonly esAdmin = signal(false);
  readonly emailVerificado = signal(true);
  readonly consentimientoVigente = signal(true);
  logout = vi.fn(async () => true);
}

const layout = { esMovil: signal(false), esTablet: signal(false), esEscritorio: signal(true) };

/** jsdom no calcula tamaños: sin esto la trampa de foco de los diálogos no encuentra nada enfocable. */
class InteractivityCheckerJsdom {
  isDisabled = (e: HTMLElement) => e.hasAttribute('disabled');
  isVisible = () => true;
  isFocusable = (e: HTMLElement) => e.matches('button, input, a[href], [tabindex]');
  isTabbable = (e: HTMLElement) => this.isFocusable(e) && e.tabIndex >= 0;
}

let auth: AuthServiceFalso;
let harness: RouterTestingHarness;

beforeEach(async () => {
  auth = new AuthServiceFalso();
  layout.esMovil.set(false);
  layout.esTablet.set(false);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        {
          path: '',
          component: ShellComponent,
          children: [
            { path: 'inicio', title: 'Inicio', component: Pagina },
            { path: 'comidas', title: 'Comidas', component: Pagina },
            { path: 'estadisticas', title: 'Estadísticas', component: Pagina },
            { path: 'actividad', data: { tituloPagina: 'Mi actividad' }, component: Pagina },
          ],
        },
        {
          path: 'admin',
          component: AdminLayoutComponent,
          children: [{ path: 'usuarios', title: 'Usuarios', component: Pagina }],
        },
        { path: 'login', component: AuthLayoutComponent, children: [{ path: '', component: Pagina }] },
      ]),
      provideLucideIcons(...ICONOS_APP),
      { provide: AuthService, useValue: auth },
      { provide: LayoutService, useValue: layout },
      { provide: InteractivityChecker, useClass: InteractivityCheckerJsdom },
    ],
  });
  confirmar = vi.spyOn(TestBed.inject(NsConfirmService), 'confirmar').mockResolvedValue(true);
  harness = await RouterTestingHarness.create();
});

afterEach(() => document.querySelector('.cdk-overlay-container')?.replaceChildren());

let confirmar: ReturnType<typeof vi.spyOn>;
/** Deja que se resuelva la confirmación (async) antes de comprobar el logout. */
const esperar = () => new Promise((r) => setTimeout(r));

const raiz = () => harness.fixture.nativeElement as HTMLElement;
const textos = (selector: string, en: ParentNode = raiz()) =>
  [...en.querySelectorAll(selector)].map((e) => e.textContent?.trim());

describe('ShellComponent', () => {
  it('pinta la barra lateral con los grupos del deportista, Cerrar sesión abajo y el título en la cabecera', async () => {
    await harness.navigateByUrl('/inicio');
    expect(textos('ns-sidebar .ns-nav__titulo')).toEqual(['Principal', 'Rendimiento', 'Inteligencia']);
    expect(textos('ns-sidebar .ns-nav__etiqueta')).toEqual([
      'Inicio',
      'Comidas',
      'Mis alimentos',
      'Planificador',
      'Recetas',
      'Actividad',
      'Asistente IA',
    ]);
    expect(textos('ns-topbar h1')).toEqual(['Inicio']);
    expect(raiz().querySelector('ns-bottom-nav')).toBeNull();
    expect(raiz().querySelector('main#contenido')).not.toBeNull();

    (raiz().querySelector('.ns-sidebar__salir') as HTMLButtonElement).click();
    await esperar();
    expect(confirmar).toHaveBeenCalledWith(expect.objectContaining({ titulo: '¿Cerrar sesión?' }));
    expect(auth.logout).toHaveBeenCalled();
  });

  it('Cerrar sesión pide confirmación: si se cancela, no sale', async () => {
    await harness.navigateByUrl('/inicio');
    confirmar.mockResolvedValueOnce(false);
    (raiz().querySelector('.ns-sidebar__salir') as HTMLButtonElement).click();
    await esperar();
    expect(confirmar).toHaveBeenCalled();
    expect(auth.logout).not.toHaveBeenCalled();
  });

  it('la cabecera de ordenador no lleva el botón de la cámara (solo el menú del usuario)', async () => {
    await harness.navigateByUrl('/inicio');
    expect(raiz().querySelector('.ns-topbar__rapido')).toBeNull();
    expect(raiz().querySelector('ns-topbar [aria-label^="Registrar comida"]')).toBeNull();
    expect(raiz().querySelector('.ns-topbar__usuario')).not.toBeNull();
  });

  it('el menú del usuario tiene Perfil y Configuración (Cerrar sesión está en la barra lateral)', async () => {
    await harness.navigateByUrl('/inicio');
    (raiz().querySelector('.ns-topbar__usuario') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    const menu = document.querySelector('.ns-menu') as HTMLElement;
    expect(textos('.ns-menu__item .ns-menu__etiqueta', menu)).toEqual(['Perfil', 'Configuración']);
    expect(menu.querySelector('.ns-menu__perfil')?.textContent).toContain('alex@correo.com');
  });

  it('usa data.tituloPagina si la ruta lo define', async () => {
    await harness.navigateByUrl('/actividad');
    expect(textos('ns-topbar h1')).toEqual(['Mi actividad']);
  });

  it('quien no es ADMIN no ve Administración', async () => {
    await harness.navigateByUrl('/inicio');
    expect(textos('ns-sidebar .ns-nav__titulo')).not.toContain('Administración');
    expect(raiz().querySelector('.ns-shell__franja-admin')).toBeNull();
  });

  it('marca el enlace activo con clase y aria-current', async () => {
    await harness.navigateByUrl('/comidas');
    const activos = raiz().querySelectorAll('ns-sidebar .ns-nav__enlace--activo');
    expect(activos.length).toBe(1);
    expect(activos[0].getAttribute('href')).toBe('/comidas');
    expect(activos[0].getAttribute('aria-current')).toBe('page');
  });

  it('"Saltar al contenido" lleva el foco al <main>', async () => {
    await harness.navigateByUrl('/inicio');
    document.body.appendChild(raiz());
    (raiz().querySelector('.ns-shell__saltar') as HTMLAnchorElement).click();
    expect(document.activeElement?.id).toBe('contenido');
    raiz().remove();
  });

  it('en tablet colapsa la sidebar', async () => {
    layout.esTablet.set(true);
    await harness.navigateByUrl('/inicio');
    expect(raiz().querySelector('ns-sidebar')?.classList).toContain('ns-sidebar--colapsada');
    expect(raiz().querySelector('ns-nav-lista')?.classList).toContain('ns-nav--colapsada');
  });

  describe('en móvil', () => {
    beforeEach(() => layout.esMovil.set(true));

    it('cambia la barra lateral por la cabecera móvil y la barra inferior', async () => {
      await harness.navigateByUrl('/inicio');
      expect(raiz().querySelector('ns-sidebar')).toBeNull();
      expect(textos('ns-bottom-nav .ns-bottom-nav__enlace')).toEqual(['Inicio', 'Comidas', 'Actividad', 'Perfil']);
      expect(raiz().querySelector('ns-bottom-nav a[aria-current="page"]')?.textContent).toContain('Inicio');
      // Cabecera: «+», Recetas, logotipo, Asistente IA y Configuración; el título solo para lectores.
      expect(raiz().querySelector('ns-topbar a[aria-label="Recetas"]')).not.toBeNull();
      expect(raiz().querySelector('ns-topbar a[aria-label="Asistente IA"]')).not.toBeNull();
      expect(raiz().querySelector('ns-topbar h1.ns-sr-only')?.textContent).toBe('Inicio');
    });

    it('«+» lleva a Planificador y Crear alimento', async () => {
      await harness.navigateByUrl('/inicio');
      (raiz().querySelector('.ns-topbar__icono--mas') as HTMLButtonElement).click();
      await harness.fixture.whenStable();
      const menu = document.querySelector('.ns-menu') as HTMLElement;
      expect(textos('.ns-menu__item', menu)).toEqual(['Planificador', 'Crear alimento']);
      expect(menu.querySelector('a[href="/mis-alimentos?crear=1"]')).not.toBeNull();
    });

    it('Configuración abre su menú con Cerrar sesión', async () => {
      await harness.navigateByUrl('/inicio');
      (raiz().querySelector('ns-topbar button[aria-label="Configuración"]') as HTMLButtonElement).click();
      await harness.fixture.whenStable();
      const menu = document.querySelector('.ns-menu') as HTMLElement;
      expect(textos('.ns-menu__item', menu)).toEqual(['Configuración', 'Cerrar sesión']);
      (menu.querySelector('.ns-menu__item--salir') as HTMLButtonElement).click();
      await esperar();
      expect(confirmar).toHaveBeenCalled();
      expect(auth.logout).toHaveBeenCalled();
    });

    it('Actividad abre Entrenamientos y Estadísticas, y se marca activa en ellas', async () => {
      await harness.navigateByUrl('/estadisticas');
      const actividad = [...raiz().querySelectorAll<HTMLButtonElement>('ns-bottom-nav button')].find((b) =>
        b.textContent?.includes('Actividad'),
      )!;
      expect(actividad.getAttribute('aria-current')).toBe('page');
      actividad.click();
      await harness.fixture.whenStable();
      const sheet = document.querySelector('ns-registrar-sheet') as HTMLElement;
      expect(textos('.ns-registrar__etiqueta', sheet)).toEqual(['Entrenamientos', 'Estadísticas']);
    });

    it('el botón central abre el bottom sheet de registro', async () => {
      await harness.navigateByUrl('/inicio');
      (raiz().querySelector('.ns-bottom-nav__registrar') as HTMLButtonElement).click();
      await harness.fixture.whenStable();
      const sheet = document.querySelector('ns-registrar-sheet') as HTMLElement;
      expect(sheet).not.toBeNull();
      expect(textos('.ns-registrar__etiqueta', sheet)).toEqual(['Foto del plato', 'Escanear código']);
      expect(sheet.querySelector('a[href="/escaner"]')).not.toBeNull();
    });
  });
});

describe('Navegación del administrador', () => {
  beforeEach(() => auth.esAdmin.set(true));

  it('barra lateral: Principal, Administración e Inteligencia, sin los apartados del deportista', async () => {
    await harness.navigateByUrl('/admin/usuarios');
    expect(textos('ns-sidebar .ns-nav__titulo')).toEqual(['Principal', 'Administración', 'Inteligencia']);
    expect(textos('ns-sidebar .ns-nav__etiqueta')).toEqual(['Inicio', 'Usuarios', 'Catálogo', 'Asistente IA']);
    expect(raiz().querySelector('ns-sidebar a[href="/comidas"]')).toBeNull();
    expect(raiz().querySelector('ns-sidebar .ns-nav__enlace--activo')?.getAttribute('href')).toBe('/admin/usuarios');
    expect(raiz().querySelector('ns-sidebar .ns-sidebar__marca')?.getAttribute('href')).toBe('/admin/inicio');
  });

  it('franja verde y distintivo "Admin" en la cabecera', async () => {
    await harness.navigateByUrl('/admin/usuarios');
    expect(raiz().querySelector('.ns-shell__franja-admin')).not.toBeNull();
    expect(raiz().querySelector('.ns-topbar__admin')?.textContent?.trim()).toBe('Admin');
    expect(textos('ns-topbar h1')).toEqual(['Usuarios']);
  });

  it('se aplica por el rol también fuera de /admin (p. ej. Asistente o Configuración)', async () => {
    await harness.navigateByUrl('/inicio');
    expect(textos('ns-sidebar .ns-nav__etiqueta')).toEqual(['Inicio', 'Usuarios', 'Catálogo', 'Asistente IA']);
    expect(raiz().querySelector('.ns-shell__franja-admin')).not.toBeNull();
  });

  it('menú de perfil: Perfil (de la cuenta) y Configuración; Cerrar sesión solo en la barra lateral', async () => {
    await harness.navigateByUrl('/admin/usuarios');
    (raiz().querySelector('.ns-topbar__usuario') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    const menu = document.querySelector('.ns-menu') as HTMLElement;
    expect(textos('.ns-menu__item .ns-menu__etiqueta', menu)).toEqual(['Perfil', 'Configuración']);
    expect(menu.querySelector('a[href="/admin/perfil"]')).not.toBeNull();
    expect(menu.querySelector('.ns-menu__item--salir')).toBeNull();
    expect(raiz().querySelector('ns-sidebar .ns-sidebar__salir')).not.toBeNull();
  });

  describe('en móvil', () => {
    beforeEach(() => layout.esMovil.set(true));

    it('cabecera Asistente IA · logotipo · Configuración y barra inferior de cuatro accesos', async () => {
      await harness.navigateByUrl('/admin/usuarios');
      expect(raiz().querySelector('ns-sidebar')).toBeNull();
      expect(raiz().querySelector('ns-topbar a[aria-label="Asistente IA"]')).not.toBeNull();
      expect(raiz().querySelector('ns-topbar button[aria-label="Configuración"]')).not.toBeNull();
      expect(raiz().querySelector('ns-topbar a[aria-label="Recetas"]')).toBeNull();
      expect(raiz().querySelector('.ns-topbar__icono--mas')).toBeNull();
      expect(raiz().querySelector('ns-topbar .ns-topbar__marca')?.getAttribute('href')).toBe('/admin/inicio');

      expect(textos('ns-bottom-nav .ns-bottom-nav__enlace')).toEqual(['Inicio', 'Usuarios', 'Catálogo', 'Perfil']);
      expect(raiz().querySelector('.ns-bottom-nav__registrar')).toBeNull();
      expect(raiz().querySelector('ns-bottom-nav a[aria-current="page"]')?.textContent).toContain('Usuarios');
    });

    it('Configuración abre su menú con Cerrar sesión', async () => {
      await harness.navigateByUrl('/admin/usuarios');
      (raiz().querySelector('ns-topbar button[aria-label="Configuración"]') as HTMLButtonElement).click();
      await harness.fixture.whenStable();
      const menu = document.querySelector('.ns-menu') as HTMLElement;
      expect(textos('.ns-menu__item', menu)).toEqual(['Configuración', 'Cerrar sesión']);
    });
  });
});

describe('AuthLayoutComponent', () => {
  it('pinta el panel de marca con el eslogan y tres beneficios, y la página a la derecha', async () => {
    await harness.navigateByUrl('/login');
    expect(raiz().querySelector('.ns-auth__eslogan')?.textContent).toContain(
      'Tu nutrición deportiva, impulsada por inteligencia artificial',
    );
    expect(raiz().querySelectorAll('.ns-auth__beneficio').length).toBe(3);
    expect(raiz().querySelector('.ns-auth__formulario p')?.textContent).toBe('Página');
  });
});
