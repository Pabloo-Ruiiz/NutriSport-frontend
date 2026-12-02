import { DialogRef } from '@angular/cdk/dialog';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideLucideIcons } from '@lucide/angular';

import { AuthService } from '@core/services/auth.service';
import { FotoPerfilService } from '@core/services/foto-perfil.service';
import { ICONOS_APP } from '@shared/design/iconos';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import { FotoPerfilDialogComponent } from './foto-perfil-dialog.component';

const CLAVE = 'nutrisport.foto-perfil.';
const FOTO = 'data:image/jpeg;base64,AAAA';

const cuenta = signal<{ id: string; nombre: string } | null>({ id: 'u-1', nombre: 'Álex Romero' });

beforeEach(() => {
  localStorage.clear();
  cuenta.set({ id: 'u-1', nombre: 'Álex Romero' });
  TestBed.configureTestingModule({
    providers: [{ provide: AuthService, useValue: { cuenta } }, provideLucideIcons(...ICONOS_APP)],
  });
});

describe('FotoPerfilService', () => {
  it('guarda una foto por cuenta en este navegador y la relee al cambiar de cuenta', () => {
    const fotos = TestBed.inject(FotoPerfilService);
    expect(fotos.foto()).toBeNull();

    expect(fotos.guardar(FOTO)).toBe(true);
    expect(fotos.foto()).toBe(FOTO);
    expect(localStorage.getItem(CLAVE + 'u-1')).toBe(FOTO);

    cuenta.set({ id: 'u-2', nombre: 'Otra' });
    expect(fotos.foto()).toBeNull();
    cuenta.set(null);
    expect(fotos.foto()).toBeNull();
    cuenta.set({ id: 'u-1', nombre: 'Álex Romero' });
    expect(fotos.foto()).toBe(FOTO);
  });

  it('eliminar borra la foto de la cuenta (también la de una cuenta ya cerrada, por id)', () => {
    const fotos = TestBed.inject(FotoPerfilService);
    fotos.guardar(FOTO);
    fotos.eliminar();
    expect(fotos.foto()).toBeNull();
    expect(localStorage.getItem(CLAVE + 'u-1')).toBeNull();

    localStorage.setItem(CLAVE + 'u-9', FOTO);
    fotos.eliminar('u-9');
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
    TestBed.configureTestingModule({
      providers: [
        { provide: DialogRef, useValue: { close: cerrar } },
        { provide: NsToastService, useValue: toasts },
      ],
    });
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
    const { el, boton } = crear();
    expect(el.querySelector('.ns-fp__circulo')?.textContent?.trim()).toBe('ÁR');
    expect(boton('Eliminar la foto')).toBeUndefined();
  });

  it('un archivo que no es imagen muestra el error y no cambia la foto', async () => {
    const { el, elegir } = crear();
    await elegir(new File(['hola'], 'notas.txt', { type: 'text/plain' }));
    expect(el.textContent).toContain('El archivo no es una imagen');
    expect(TestBed.inject(FotoPerfilService).foto()).toBeNull();
  });

  it('una imagen se recorta, se ve en la vista previa y se guarda al confirmar', async () => {
    const { el, boton, elegir } = crear();
    await elegir(new File(['x'], 'yo.png', { type: 'image/png' }));

    expect(el.textContent).toContain('Así se verá tu foto de perfil');
    expect(el.querySelector<HTMLImageElement>('.ns-fp__circulo img')?.getAttribute('src')).toBe(FOTO);
    expect(TestBed.inject(FotoPerfilService).foto()).toBeNull();

    boton('Guardar foto')!.click();
    expect(TestBed.inject(FotoPerfilService).foto()).toBe(FOTO);
    expect(localStorage.getItem(CLAVE + 'u-1')).toBe(FOTO);
    expect(toasts.exito).toHaveBeenCalledWith('Foto de perfil actualizada');
    expect(cerrar).toHaveBeenCalled();
  });

  it('con foto, «Eliminar la foto» la borra y vuelven las iniciales', () => {
    TestBed.inject(FotoPerfilService).guardar(FOTO);
    const { boton } = crear();
    boton('Eliminar la foto')!.click();
    expect(TestBed.inject(FotoPerfilService).foto()).toBeNull();
    expect(toasts.exito).toHaveBeenCalledWith('Foto de perfil eliminada');
    expect(cerrar).toHaveBeenCalled();
  });
});
