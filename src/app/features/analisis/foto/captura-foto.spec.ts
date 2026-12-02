import { signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideLucideIcons } from '@lucide/angular';

import { LayoutService } from '@core/layout/layout.service';
import { ICONOS_APP } from '@shared/design/iconos';
import { CapturaFotoComponent, camaraCompatible, motivoFallo } from './captura-foto.component';

/** Pista de vídeo falsa: cuenta las veces que se detiene. */
function pista(facingMode = 'environment') {
  return { stop: vi.fn(), getSettings: () => ({ facingMode, deviceId: 'cam-1' }) };
}

function flujo(p = pista()) {
  return { getTracks: () => [p], getVideoTracks: () => [p] } as unknown as MediaStream;
}

let getUserMedia: ReturnType<typeof vi.fn>;
let camaras: { kind: string; deviceId: string }[];

function simularCamara(seguro = true): void {
  Object.defineProperty(window, 'isSecureContext', { value: seguro, configurable: true });
  Object.defineProperty(navigator, 'mediaDevices', {
    value: { getUserMedia, enumerateDevices: vi.fn(async () => camaras) },
    configurable: true,
  });
}

async function crear(): Promise<ComponentFixture<CapturaFotoComponent>> {
  const fixture = TestBed.createComponent(CapturaFotoComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

const boton = (raiz: HTMLElement, texto: string) =>
  [...raiz.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent?.includes(texto) || b.getAttribute('aria-label')?.includes(texto),
  );

async function pulsarHacerFoto(fixture: ComponentFixture<CapturaFotoComponent>): Promise<HTMLElement> {
  const raiz = fixture.nativeElement as HTMLElement;
  boton(raiz, 'Hacer foto')!.click();
  for (let i = 0; i < 4; i++) {
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
  }
  await fixture.whenStable();
  return raiz;
}

beforeEach(() => {
  getUserMedia = vi.fn(async () => flujo());
  camaras = [{ kind: 'videoinput', deviceId: 'cam-1' }];
  // jsdom no reproduce vídeo.
  HTMLMediaElement.prototype.play = vi.fn(async () => undefined);
  TestBed.configureTestingModule({
    providers: [provideLucideIcons(...ICONOS_APP), { provide: LayoutService, useValue: { esMovil: signal(false) } }],
  });
});

describe('motivoFallo y camaraCompatible', () => {
  it('traduce los errores de getUserMedia', () => {
    expect(motivoFallo(new DOMException('', 'NotAllowedError'))).toBe('denegado');
    expect(motivoFallo(new DOMException('', 'NotFoundError'))).toBe('sin-camara');
    expect(motivoFallo(new DOMException('', 'NotReadableError'))).toBe('ocupada');
    expect(motivoFallo(new Error('raro'))).toBe('no-compatible');
  });

  it('exige contexto seguro (HTTPS o localhost) y getUserMedia', () => {
    simularCamara(false);
    expect(camaraCompatible()).toBe(false);
    simularCamara(true);
    expect(camaraCompatible()).toBe(true);
  });
});

describe('CapturaFotoComponent', () => {
  it('inicial: "Hacer foto" y "Subir imagen", sin icono redundante encima', async () => {
    const raiz = (await crear()).nativeElement as HTMLElement;
    expect(boton(raiz, 'Hacer foto')).toBeTruthy();
    expect(boton(raiz, 'Subir imagen')).toBeTruthy();
    expect(raiz.textContent).toContain('JPEG o PNG hasta 10 MB');
  });

  it('sin cámara compatible ofrece subir una imagen', async () => {
    simularCamara(false);
    const raiz = await pulsarHacerFoto(await crear());
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(raiz.querySelector('[role=alert]')?.textContent).toContain('no puede abrir la cámara');
    expect(boton(raiz, 'Subir imagen')).toBeTruthy();
  });

  it('permiso denegado: lo explica y permite volver a intentarlo', async () => {
    simularCamara();
    getUserMedia.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'));
    const raiz = await pulsarHacerFoto(await crear());
    expect(raiz.textContent).toContain('No tenemos permiso para usar la cámara');
    expect(boton(raiz, 'Volver a intentar')).toBeTruthy();
  });

  it('abre la cámara trasera con la vista en directo y la libera al cancelar', async () => {
    simularCamara();
    const p = pista();
    getUserMedia.mockResolvedValueOnce(flujo(p));
    const fixture = await crear();
    const raiz = await pulsarHacerFoto(fixture);
    expect(getUserMedia.mock.calls[0][0].video.facingMode).toEqual({ ideal: 'environment' });
    expect(raiz.querySelector('video')).toBeTruthy();
    expect(raiz.querySelector('[role=dialog]')).toBeTruthy();
    // Una sola cámara: no se ofrece cambiar.
    expect(boton(raiz, 'Cambiar de cámara')!.disabled).toBe(true);

    boton(raiz, 'Cancelar')!.click();
    fixture.detectChanges();
    expect(p.stop).toHaveBeenCalled();
    expect(raiz.querySelector('video')).toBeNull();
    expect(boton(raiz, 'Hacer foto')).toBeTruthy();
  });

  it('con varias cámaras permite cambiar; Escape la cierra y salir de la pantalla la libera', async () => {
    simularCamara();
    camaras = [
      { kind: 'videoinput', deviceId: 'cam-1' },
      { kind: 'videoinput', deviceId: 'cam-2' },
    ];
    const p = pista();
    getUserMedia.mockResolvedValue(flujo(p));
    const fixture = await crear();
    const raiz = await pulsarHacerFoto(fixture);
    expect(boton(raiz, 'Cambiar de cámara')!.disabled).toBe(false);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(p.stop).toHaveBeenCalled();

    await pulsarHacerFoto(fixture);
    p.stop.mockClear();
    fixture.destroy();
    expect(p.stop).toHaveBeenCalled();
  });
});
