import { DialogRef } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideLucideIcons } from '@lucide/angular';

import { AuthService } from '@core/services/auth.service';
import { FotoPerfilService } from '@core/services/foto-perfil.service';
import { ICONOS_APP } from '@shared/design/iconos';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import { FotoPerfilDialogComponent } from './foto-perfil-dialog.component';

const URL = '/api/v1/cuenta/foto';
const CLAVE = 'nutrisport.foto-perfil.';
const FOTO = 'data:image/jpeg;base64,AAAA';

const cuenta = signal<{ id: string; nombre: string; roles?: string[] } | null>({ id: 'u-1', nombre: 'Álex Romero' });
/** Se pide al usarlo: inyectarlo antes impediría a cada describe ajustar sus proveedores. */
const http = () => TestBed.inject(HttpTestingController);

beforeEach(() => {
  localStorage.clear();
  cuenta.set({ id: 'u-1', nombre: 'Álex Romero' });
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: AuthService, useValue: { cuenta } },
      provideLucideIcons(...ICONOS_APP),
    ],
  });
});

afterEach(() => http().verify());

/** Crea el servicio y responde al GET inicial de la cuenta con sesión. */
function servicio(fotoServidor: string | null = null): FotoPerfilService {
  const fotos = TestBed.inject(FotoPerfilService);
  TestBed.tick();
  http().expectOne({ method: 'GET', url: URL }).flush({ foto: fotoServidor });
  return fotos;
}

describe('FotoPerfilService', () => {
  it('una cuenta ADMIN lleva el logotipo de NutriSport y no pide foto al servidor', () => {
    cuenta.set({ id: 'a-1', nombre: 'Admin', roles: ['ADMIN', 'DEPORTISTA'] });
    const fotos = TestBed.inject(FotoPerfilService);
    TestBed.tick();
    http().expectNone(URL);
    expect(fotos.foto()).toBe('marca/logo-mark.svg');
    expect(fotos.esLogo()).toBe(true);
  });

  it('pide la foto al servidor y la vuelve a pedir al cambiar de cuenta (sin sesión, null)', () => {
    const fotos = servicio(FOTO);
    expect(fotos.foto()).toBe(FOTO);

    cuenta.set({ id: 'u-2', nombre: 'Otra' });
    TestBed.tick();
    http().expectOne(URL).flush({ foto: null });
    expect(fotos.foto()).toBeNull();

    cuenta.set(null);
    TestBed.tick();
    expect(fotos.foto()).toBeNull();
  });

  it('guardar hace PUT /cuenta/foto y eliminar, DELETE', async () => {
    const fotos = servicio();
    const guardado = fotos.guardar(FOTO);
    const put = http().expectOne({ method: 'PUT', url: URL });
    expect(put.request.body).toEqual({ foto: FOTO });
    put.flush({ foto: FOTO });
    await guardado;
    expect(fotos.foto()).toBe(FOTO);

    const borrado = fotos.eliminar();
    http().expectOne({ method: 'DELETE', url: URL }).flush(null);
    await borrado;
    expect(fotos.foto()).toBeNull();
  });

  it('si guardar falla, lanza el error y no cambia la foto', async () => {
    const fotos = servicio();
    const guardado = fotos.guardar(FOTO);
    http().expectOne({ method: 'PUT', url: URL }).flush(null, { status: 400, statusText: 'Bad Request' });
    await expect(guardado).rejects.toBeTruthy();
    expect(fotos.foto()).toBeNull();
  });

  it('una foto antigua guardada solo en el navegador se sube si el servidor no tiene y se borra de aquí', () => {
    localStorage.setItem(CLAVE + 'u-1', FOTO);
    const fotos = TestBed.inject(FotoPerfilService);
    TestBed.tick();
    http().expectOne({ method: 'GET', url: URL }).flush({ foto: null });
    http().expectOne({ method: 'PUT', url: URL }).flush({ foto: FOTO });
    expect(fotos.foto()).toBe(FOTO);
    expect(localStorage.getItem(CLAVE + 'u-1')).toBeNull();
  });

  it('olvidarLocal borra la copia antigua de una cuenta', () => {
    const fotos = servicio();
    localStorage.setItem(CLAVE + 'u-9', FOTO);
    fotos.olvidarLocal('u-9');
    expect(localStorage.getItem(CLAVE + 'u-9')).toBeNull();
  });
});

describe('FotoPerfilDialogComponent', () => {
  const cerrar = vi.fn();
  let toasts: { exito: ReturnType<typeof vi.fn>; info: ReturnType<typeof vi.fn> };

  function crear() {
    const fixture = TestBed.createComponent(FotoPerfilDialogComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const boton = (texto: string) =>
      [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(texto));
    const elegir = async (archivo: File) => {
      const entrada = el.querySelector<HTMLInputElement>('input[type=file]:not([capture])')!;
      Object.defineProperty(entrada, 'files', { value: [archivo], configurable: true });
      entrada.dispatchEvent(new Event('change'));
      await new Promise((r) => setTimeout(r));
      fixture.detectChanges();
    };
    return { fixture, el, boton, elegir };
  }

  beforeEach(() => {
    cerrar.mockReset();
    toasts = { exito: vi.fn(), info: vi.fn() };
    TestBed.overrideProvider(DialogRef, { useValue: { close: cerrar } });
    TestBed.overrideProvider(NsToastService, { useValue: toasts });
    // jsdom no decodifica imágenes ni dibuja en canvas: se simulan.
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width: 800, height: 600, close: vi.fn() })),
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(FOTO);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sin foto muestra las iniciales y no ofrece eliminar', () => {
    servicio();
    const { el, boton } = crear();
    expect(el.querySelector('.ns-fp__circulo')?.textContent?.trim()).toBe('ÁR');
    expect(boton('Eliminar la foto')).toBeUndefined();
    expect(el.textContent).toContain('También la ve el equipo de administración');
  });

  it('un archivo que no es imagen muestra el error y no cambia la foto', async () => {
    servicio();
    const { el, elegir } = crear();
    await elegir(new File(['hola'], 'notas.txt', { type: 'text/plain' }));
    expect(el.textContent).toContain('El archivo no es una imagen');
    expect(TestBed.inject(FotoPerfilService).foto()).toBeNull();
  });

  it('una imagen se recorta, se ve en la vista previa y se guarda en el servidor al confirmar', async () => {
    servicio();
    const { el, boton, elegir } = crear();
    await elegir(new File(['x'], 'yo.png', { type: 'image/png' }));

    expect(el.textContent).toContain('Así se verá tu foto de perfil');
    expect(el.querySelector<HTMLImageElement>('.ns-fp__circulo img')?.getAttribute('src')).toBe(FOTO);

    boton('Guardar foto')!.click();
    http().expectOne({ method: 'PUT', url: URL }).flush({ foto: FOTO });
    await new Promise((r) => setTimeout(r));
    expect(TestBed.inject(FotoPerfilService).foto()).toBe(FOTO);
    expect(toasts.exito).toHaveBeenCalledWith('Foto de perfil actualizada');
    expect(cerrar).toHaveBeenCalled();
  });

  it('si el servidor rechaza la foto, muestra el motivo y no cierra', async () => {
    servicio();
    const { fixture, el, boton, elegir } = crear();
    await elegir(new File(['x'], 'yo.png', { type: 'image/png' }));
    boton('Guardar foto')!.click();
    http()
      .expectOne({ method: 'PUT', url: URL })
      .flush(
        {
          status: 400,
          codigo: 'VALIDACION',
          title: 'Datos no válidos',
          detail: 'La petición contiene datos no válidos',
          errors: [{ campo: 'foto', mensaje: 'La imagen no puede pasar de 512 KB' }],
        },
        { status: 400, statusText: 'Bad Request' },
      );
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
    expect(el.textContent).toContain('La imagen no puede pasar de 512 KB');
    expect(cerrar).not.toHaveBeenCalled();
  });

  it('con foto, «Eliminar la foto» la borra en el servidor y vuelven las iniciales', async () => {
    servicio(FOTO);
    const { boton } = crear();
    boton('Eliminar la foto')!.click();
    http().expectOne({ method: 'DELETE', url: URL }).flush(null);
    await new Promise((r) => setTimeout(r));
    expect(TestBed.inject(FotoPerfilService).foto()).toBeNull();
    expect(toasts.exito).toHaveBeenCalledWith('Foto de perfil eliminada');
    expect(cerrar).toHaveBeenCalled();
  });
});
