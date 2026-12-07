import { InteractivityChecker } from '@angular/cdk/a11y';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideLucideIcons } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';

import { errorInterceptor } from '@core/interceptors/error.interceptor';
import { LayoutService } from '@core/layout/layout.service';
import type { CuentaResponse, TokenResponse } from '@core/models';
import { AuthService } from '@core/services/auth.service';
import { ICONOS_APP } from '@shared/design/iconos';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import { NsConfirmService } from '@shared/ui/overlay/confirm.service';
import { RUTAS_CONFIGURACION } from './configuracion.routes';

@Component({ template: '<p>Destino</p>' })
class Destino {}

const CUENTA: CuentaResponse = {
  id: 'c-1',
  nombre: 'Ana López',
  email: 'ana@correo.com',
  roles: ['DEPORTISTA'],
  estado: 'ACTIVO',
  emailVerificado: true,
  consentimientoSaludVigente: true,
  unidades: 'METRICO',
  insightsActivos: true,
};

class InteractivityCheckerJsdom {
  isDisabled = (e: HTMLElement) => e.hasAttribute('disabled');
  isVisible = () => true;
  isFocusable = (e: HTMLElement) => e.matches('button, input, a[href], [tabindex]');
  isTabbable = (e: HTMLElement) => this.isFocusable(e) && e.tabIndex >= 0;
}

const layout = { esMovil: signal(false), esTablet: signal(false), esEscritorio: signal(true) };
let harness: RouterTestingHarness;
let http: HttpTestingController;
let auth: AuthService;
let confirmar: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  layout.esMovil.set(false);
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([errorInterceptor])),
      provideHttpClientTesting(),
      provideRouter([
        { path: 'configuracion', children: RUTAS_CONFIGURACION },
        { path: '**', component: Destino },
      ]),
      provideLucideIcons(...ICONOS_APP),
      { provide: LayoutService, useValue: layout },
      { provide: InteractivityChecker, useClass: InteractivityCheckerJsdom },
    ],
  });
  http = TestBed.inject(HttpTestingController);
  auth = TestBed.inject(AuthService);
  confirmar = vi.spyOn(TestBed.inject(NsConfirmService), 'confirmar');
  await entrar(CUENTA);
  harness = await RouterTestingHarness.create();
});

afterEach(() => {
  // La foto de perfil (FotoPerfilService) se pide al haber sesión; aquí no se comprueba.
  http.match((r) => r.url.endsWith('/cuenta/foto'));
  http.verify();
  document.querySelector('.cdk-overlay-container')?.replaceChildren();
});

async function entrar(cuenta: CuentaResponse): Promise<void> {
  const login = firstValueFrom(auth.login({ email: cuenta.email, password: 'x', mantenerSesion: false }));
  const token: TokenResponse = { accessToken: 'abc', tipo: 'Bearer', expiraEn: 900, cuenta };
  http.expectOne('/api/v1/auth/login').flush(token);
  await login;
}

const raiz = () => harness.fixture.nativeElement as HTMLElement;
const url = () => TestBed.inject(Router).url;
const esperar = async () => {
  await harness.fixture.whenStable();
  await new Promise((resolver) => setTimeout(resolver));
  await harness.fixture.whenStable();
};
const boton = (texto: string) =>
  [...raiz().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(texto))!;
function escribir(input: Element, valor: string): void {
  (input as HTMLInputElement).value = valor;
  input.dispatchEvent(new Event('input'));
}
const titulosToast = () =>
  TestBed.inject(NsToastService)
    .visibles()
    .map((t) => t.titulo);
const errorValidacion = (campo: string, mensaje: string) => ({
  cuerpo: {
    status: 400,
    codigo: 'VALIDACION',
    title: 'Datos no válidos',
    detail: 'No válidos',
    errors: [{ campo, mensaje }],
  },
  opciones: { status: 400, statusText: 'Bad Request' },
});

describe('Configuración · navegación', () => {
  it('en escritorio /configuracion abre Cuenta con la navegación lateral', async () => {
    await harness.navigateByUrl('/configuracion');
    expect(url()).toBe('/configuracion/cuenta');
    const enlaces = [...raiz().querySelectorAll('.ns-config__enlace .ns-config__etiqueta')].map((e) =>
      e.textContent?.trim(),
    );
    expect(enlaces).toEqual(['Cuenta', 'Seguridad', 'Privacidad y datos', 'Uso de IA']);
    expect(raiz().querySelector('.ns-config__enlace--activo')?.getAttribute('aria-current')).toBe('page');
  });

  it('en móvil /configuracion es la lista y cada sección tiene "Volver"', async () => {
    layout.esMovil.set(true);
    await harness.navigateByUrl('/configuracion');
    expect(url()).toBe('/configuracion');
    expect(raiz().querySelectorAll('.ns-config__fila').length).toBe(4);

    await harness.navigateByUrl('/configuracion/seguridad');
    expect(raiz().querySelector('.ns-config__fila')).toBeNull();
    expect(raiz().querySelector('.ns-config__volver')?.getAttribute('href')).toBe('/configuracion');
  });
});

describe('CuentaDatosComponent', () => {
  it('envía en PATCH solo lo que cambia; unidades está deshabilitado', async () => {
    await harness.navigateByUrl('/configuracion/cuenta');
    expect((raiz().querySelector('select') as HTMLSelectElement).disabled).toBe(true);
    escribir(raiz().querySelector('input[autocomplete=name]')!, 'Ana María');
    (raiz().querySelector('[role=switch]') as HTMLButtonElement).click();
    await esperar();
    raiz().querySelector('form')!.dispatchEvent(new Event('submit'));

    const peticion = http.expectOne({ method: 'PATCH', url: '/api/v1/cuenta' });
    expect(peticion.request.body).toStrictEqual({ nombre: 'Ana María', insightsActivos: false });
    peticion.flush({ ...CUENTA, nombre: 'Ana María', insightsActivos: false });
    await esperar();
    expect(auth.cuenta()?.nombre).toBe('Ana María');
    expect(titulosToast()).toContain('Cambios guardados');
  });
});

describe('SeguridadComponent', () => {
  beforeEach(() => harness.navigateByUrl('/configuracion/seguridad'));
  const formulario = (i: number) => raiz().querySelectorAll('form')[i];

  it('cambiar la contraseña cierra la sesión, avisa y va a /login', async () => {
    const [actual, nueva, confirmarPw] = formulario(0).querySelectorAll('ns-campo-password input');
    escribir(actual, 'vieja12345');
    escribir(nueva, 'Zpkm#lwtr9vbnh');
    escribir(confirmarPw, 'Zpkm#lwtr9vbnh');
    formulario(0).dispatchEvent(new Event('submit'));

    const peticion = http.expectOne({ method: 'PUT', url: '/api/v1/cuenta/password' });
    expect(peticion.request.body).toStrictEqual({ passwordActual: 'vieja12345', nuevaPassword: 'Zpkm#lwtr9vbnh' });
    peticion.flush(null, { status: 204, statusText: 'No Content' });
    await esperar();
    expect(auth.autenticado()).toBe(false);
    expect(titulosToast()).toContain('Contraseña cambiada');
    expect(url()).toBe('/login');
  });

  it('la contraseña actual incorrecta se muestra en su campo', async () => {
    const [actual, nueva, confirmarPw] = formulario(0).querySelectorAll('ns-campo-password input');
    escribir(actual, 'mal1234567');
    escribir(nueva, 'Zpkm#lwtr9vbnh');
    escribir(confirmarPw, 'Zpkm#lwtr9vbnh');
    formulario(0).dispatchEvent(new Event('submit'));
    const { cuerpo, opciones } = errorValidacion('passwordActual', 'La contraseña no es correcta');
    http.expectOne('/api/v1/cuenta/password').flush(cuerpo, opciones);
    await esperar();
    expect(formulario(0).querySelector('ns-form-field')?.textContent).toContain('La contraseña no es correcta');
    expect(auth.autenticado()).toBe(true);
  });

  it('cambiar el email muestra el mensaje genérico de la respuesta', async () => {
    escribir(formulario(1).querySelector('input[type=email]')!, 'nuevo@correo.com');
    escribir(formulario(1).querySelector('ns-campo-password input')!, 'secreta1234');
    formulario(1).dispatchEvent(new Event('submit'));
    const peticion = http.expectOne({ method: 'PUT', url: '/api/v1/cuenta/email' });
    expect(peticion.request.body).toStrictEqual({ nuevoEmail: 'nuevo@correo.com', password: 'secreta1234' });
    peticion.flush(
      { mensaje: 'Si el email es válido, te hemos enviado un enlace.' },
      { status: 202, statusText: 'Accepted' },
    );
    await esperar();
    expect(raiz().querySelector('ns-alert.ns-alert--success')?.textContent).toContain('te hemos enviado un enlace');
  });

  it('la contraseña incorrecta al cambiar el email va al campo password', async () => {
    escribir(formulario(1).querySelector('input[type=email]')!, 'nuevo@correo.com');
    escribir(formulario(1).querySelector('ns-campo-password input')!, 'mal');
    formulario(1).dispatchEvent(new Event('submit'));
    const { cuerpo, opciones } = errorValidacion('password', 'La contraseña no es correcta');
    http.expectOne('/api/v1/cuenta/email').flush(cuerpo, opciones);
    await esperar();
    const campos = [...formulario(1).querySelectorAll('ns-form-field')];
    expect(campos[1].textContent).toContain('La contraseña no es correcta');
  });

  it('"Cerrar sesión en todos los dispositivos" pide confirmación y llama a logout-todas', async () => {
    confirmar.mockResolvedValueOnce(false);
    boton('Cerrar sesión en todos').click();
    await esperar();
    http.expectNone('/api/v1/auth/logout-todas');

    confirmar.mockResolvedValueOnce(true);
    boton('Cerrar sesión en todos').click();
    await esperar();
    http.expectOne({ method: 'POST', url: '/api/v1/auth/logout-todas' }).flush(null, { status: 204, statusText: '' });
    await esperar();
    expect(auth.autenticado()).toBe(false);
    expect(url()).toBe('/login');
  });
});

describe('PrivacidadComponent', () => {
  beforeEach(() => harness.navigateByUrl('/configuracion/privacidad'));

  it('revocar pide confirmación (peligro) y recarga la cuenta', async () => {
    expect(raiz().textContent).toContain('Vigente');
    expect(raiz().textContent).toContain('sin metadatos');

    confirmar.mockResolvedValueOnce(true);
    boton('Revocar consentimiento').click();
    await esperar();
    expect(confirmar.mock.calls[0][0]).toMatchObject({ peligro: true });
    expect(confirmar.mock.calls[0][0].mensaje).toContain('no se borran');
    expect(confirmar.mock.calls[0][0].consecuencias?.join(' ')).toContain('Tus datos siguen guardados');

    http
      .expectOne({ method: 'DELETE', url: '/api/v1/cuenta/consentimiento-salud' })
      .flush(null, { status: 204, statusText: '' });
    await esperar();
    http.expectOne({ method: 'GET', url: '/api/v1/cuenta' }).flush({ ...CUENTA, consentimientoSaludVigente: false });
    await esperar();
    expect(raiz().textContent).toContain('Revocado');
    expect(boton('Volver a dar el consentimiento')).toBeTruthy();
  });

  it('"Volver a dar el consentimiento" hace POST sin confirmación', async () => {
    auth.actualizarCuenta({ ...CUENTA, consentimientoSaludVigente: false });
    await esperar();
    boton('Volver a dar el consentimiento').click();
    await esperar();
    expect(confirmar).not.toHaveBeenCalled();
    http
      .expectOne({ method: 'POST', url: '/api/v1/cuenta/consentimiento-salud' })
      .flush(null, { status: 204, statusText: '' });
    await esperar();
    http.expectOne('/api/v1/cuenta').flush(CUENTA);
    await esperar();
    expect(auth.consentimientoVigente()).toBe(true);
  });

  it('la zona de peligro tiene el borde de error', () => {
    expect(raiz().querySelector('.ns-bloque--peligro')).not.toBeNull();
  });

  describe('Exportar mis datos', () => {
    const originales = { crear: URL.createObjectURL, revocar: URL.revokeObjectURL };
    let click: ReturnType<typeof vi.spyOn>;
    let descargado: HTMLAnchorElement | null;

    beforeEach(() => {
      descargado = null;
      URL.createObjectURL = vi.fn(() => 'blob:exportacion');
      URL.revokeObjectURL = vi.fn();
      click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
        descargado = this;
      });
    });

    afterEach(() => {
      URL.createObjectURL = originales.crear;
      URL.revokeObjectURL = originales.revocar;
      click.mockRestore();
    });

    it('explica qué incluye y que nunca lleva la contraseña ni los tokens', () => {
      const texto = raiz().querySelector('[aria-labelledby="ns-exportar-titulo"]')!.textContent!;
      for (const parte of ['consentimientos', 'preferencias', 'objetivos', 'pesajes', 'favoritas', 'conversaciones']) {
        expect(texto).toContain(parte);
      }
      expect(texto).toContain('sin las imágenes');
      expect(texto).toContain('Nunca incluye tu contraseña ni tus tokens');
    });

    it('descarga el JSON con el nombre de Content-Disposition (con loading mientras tanto)', async () => {
      boton('Exportar mis datos').click();
      await esperar();
      expect(boton('Exportar mis datos').getAttribute('aria-busy')).toBe('true');

      const peticion = http.expectOne({ method: 'GET', url: '/api/v1/cuenta/exportacion' });
      expect(peticion.request.responseType).toBe('blob');
      peticion.flush(new Blob(['{}'], { type: 'application/json' }), {
        headers: { 'Content-Disposition': 'attachment; filename="nutrisport-datos-20261127.json"' },
      });
      await esperar();

      expect(click).toHaveBeenCalledOnce();
      expect(descargado!.download).toBe('nutrisport-datos-20261127.json');
      expect(titulosToast()).toContain('Datos exportados');
      expect(boton('Exportar mis datos').getAttribute('aria-busy')).not.toBe('true');
    });

    it('funciona con el consentimiento revocado', async () => {
      auth.actualizarCuenta({ ...CUENTA, consentimientoSaludVigente: false });
      await esperar();
      expect(boton('Exportar mis datos').disabled).toBe(false);
      boton('Exportar mis datos').click();
      await esperar();
      http.expectOne('/api/v1/cuenta/exportacion').flush(new Blob(['{}']));
      await esperar();
      expect(descargado!.download).toBe('nutrisport-datos.json');
    });

    it('sin el email verificado muestra el aviso con "Reenviar" y no deja exportar', async () => {
      auth.actualizarCuenta({ ...CUENTA, emailVerificado: false });
      await esperar();
      expect(raiz().textContent).toContain('Verifica tu email');
      expect(boton('Exportar mis datos').disabled).toBe(true);

      boton('Reenviar').click();
      await esperar();
      http.expectOne('/api/v1/auth/reenviar-verificacion').flush({ mensaje: 'ok' }, { status: 202, statusText: '' });
      await esperar();
    });

    it('un 403 EMAIL_NO_VERIFICADO (Blob) marca la cuenta y muestra el aviso', async () => {
      boton('Exportar mis datos').click();
      await esperar();
      const cuerpo = { status: 403, codigo: 'EMAIL_NO_VERIFICADO', title: 'Email', detail: 'Verifica tu email' };
      http
        .expectOne('/api/v1/cuenta/exportacion')
        .flush(new Blob([JSON.stringify(cuerpo)]), { status: 403, statusText: 'Forbidden' });
      await esperar();
      expect(auth.emailVerificado()).toBe(false);
      expect(boton('Reenviar')).toBeTruthy();
      expect(click).not.toHaveBeenCalled();
    });

    it('otro error se muestra con el detalle del Problem Details', async () => {
      boton('Exportar mis datos').click();
      await esperar();
      const cuerpo = { status: 503, codigo: 'SERVICIO_NO_DISPONIBLE', title: 'x', detail: 'Inténtalo más tarde' };
      http
        .expectOne('/api/v1/cuenta/exportacion')
        .flush(new Blob([JSON.stringify(cuerpo)]), { status: 503, statusText: 'Unavailable' });
      await esperar();
      expect(raiz().querySelector('ns-alert.ns-alert--error')?.textContent).toContain('Inténtalo más tarde');
    });
  });

  it('eliminar la cuenta pide la contraseña, envía inmediata y va a /login', async () => {
    (raiz().querySelector('ns-checkbox input') as HTMLInputElement).click();
    confirmar.mockResolvedValueOnce('secreta1234');
    boton('Eliminar mi cuenta').click();
    await esperar();
    expect(confirmar.mock.calls[0][0]).toMatchObject({ pedirPassword: true, peligro: true });

    const peticion = http.expectOne({ method: 'DELETE', url: '/api/v1/cuenta' });
    expect(peticion.request.body).toStrictEqual({ password: 'secreta1234', inmediata: true });
    peticion.flush(null, { status: 204, statusText: '' });
    await esperar();
    expect(auth.autenticado()).toBe(false);
    expect(titulosToast()).toContain('Cuenta eliminada');
    expect(url()).toBe('/login');
  });

  it('con la contraseña incorrecta muestra el error y no cierra la sesión', async () => {
    confirmar.mockResolvedValueOnce('mal');
    boton('Eliminar mi cuenta').click();
    await esperar();
    const { cuerpo, opciones } = errorValidacion('password', 'La contraseña no es correcta');
    const peticion = http.expectOne({ method: 'DELETE', url: '/api/v1/cuenta' });
    expect(peticion.request.body.inmediata).toBe(false);
    peticion.flush(cuerpo, opciones);
    await esperar();
    expect(raiz().querySelector('ns-alert.ns-alert--error')?.textContent).toContain('La contraseña no es correcta');
    expect(auth.autenticado()).toBe(true);
  });
});

describe('UsoIaComponent', () => {
  it('muestra los límites, el estado del email y el disclaimer', async () => {
    await harness.navigateByUrl('/configuracion/uso-ia');
    const texto = raiz().textContent!;
    expect(texto).toContain('20 análisis al día');
    expect(texto).toContain('50 mensajes al día');
    expect(texto).toContain('Verificado');
    expect(raiz().querySelector('ns-disclaimer')).not.toBeNull();
  });

  it('con el email sin verificar ofrece reenviar el correo', async () => {
    auth.actualizarCuenta({ ...CUENTA, emailVerificado: false });
    await harness.navigateByUrl('/configuracion/uso-ia');
    expect(raiz().textContent).toContain('Sin verificar');
    expect(boton('Reenviar correo de verificación')).toBeTruthy();
  });
});
