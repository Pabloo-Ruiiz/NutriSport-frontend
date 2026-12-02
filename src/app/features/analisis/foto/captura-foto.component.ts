import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  booleanAttribute,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import { LayoutService } from '@core/layout/layout.service';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsSpinnerComponent } from '@shared/ui/feedback/spinner.component';
import { idUnico } from '@shared/ui/form/control-campo';

/** Estado de la captura: elegir, cámara en marcha o fallo de la cámara. */
type Estado = 'inicial' | 'iniciando' | 'camara' | 'error';

/**
 * Motivo del fallo de la cámara, con su texto:
 * - denegado: el permiso está bloqueado (NotAllowedError, SecurityError).
 * - sin-camara: no hay ninguna (NotFoundError, OverconstrainedError).
 * - ocupada: otra aplicación la usa (NotReadableError, AbortError).
 * - no-compatible: el navegador no tiene getUserMedia o la página no es segura (HTTPS o localhost).
 */
export type FalloCamara = 'denegado' | 'sin-camara' | 'ocupada' | 'no-compatible';

export const TEXTOS_FALLO: Record<FalloCamara, { titulo: string; texto: string }> = {
  denegado: {
    titulo: 'No tenemos permiso para usar la cámara',
    texto: 'Actívalo en los permisos del navegador (el icono junto a la dirección) o sube una imagen.',
  },
  'sin-camara': {
    titulo: 'No encontramos ninguna cámara',
    texto: 'Conecta una cámara o sube una foto que ya tengas del plato.',
  },
  ocupada: {
    titulo: 'La cámara está ocupada',
    texto: 'Otra aplicación la está usando. Ciérrala y vuelve a intentarlo, o sube una imagen.',
  },
  'no-compatible': {
    titulo: 'Este navegador no puede abrir la cámara aquí',
    texto: 'Hace falta una conexión segura (HTTPS) y un navegador actualizado. Puedes subir una imagen.',
  },
};

/** Traduce el error de getUserMedia a su motivo. */
export function motivoFallo(error: unknown): FalloCamara {
  const nombre = error instanceof DOMException || error instanceof Error ? error.name : '';
  if (nombre === 'NotAllowedError' || nombre === 'SecurityError' || nombre === 'PermissionDeniedError')
    return 'denegado';
  if (nombre === 'NotFoundError' || nombre === 'OverconstrainedError' || nombre === 'DevicesNotFoundError')
    return 'sin-camara';
  if (nombre === 'NotReadableError' || nombre === 'AbortError' || nombre === 'TrackStartError') return 'ocupada';
  return 'no-compatible';
}

/** getUserMedia disponible y en un contexto seguro (HTTPS o localhost). */
export function camaraCompatible(): boolean {
  return typeof window !== 'undefined' && window.isSecureContext === true && !!navigator.mediaDevices?.getUserMedia;
}

/**
 * Captura o carga de la foto del plato (registro con foto, DESIGN.md «Registrar con foto»).
 *
 * - Inicial: "Hacer foto" y "Subir imagen" en dos tarjetas; en ordenador, también arrastrar y soltar.
 * - "Hacer foto" abre la cámara con getUserMedia (la trasera en móvil, la webcam en ordenador), con
 *   la vista en directo, guías de encuadre y los controles disparar, cambiar de cámara (si hay más
 *   de una) y cancelar. En móvil ocupa toda la pantalla. Al disparar emite la foto en JPEG.
 * - Si la cámara falla (permiso denegado, sin cámara, ocupada o navegador no compatible) lo explica
 *   y ofrece subir una imagen y, en móvil, la cámara del sistema (input con capture).
 * - La cámara se libera al cancelar, al disparar y al salir de la pantalla.
 *
 * Emite `archivo` con el archivo elegido o soltado y `capturada` con la foto de la cámara, sin
 * validarlos (lo comprueba quien los recibe).
 */
@Component({
  selector: 'app-captura-foto',
  imports: [LucideDynamicIcon, NsButtonComponent, NsSpinnerComponent],
  templateUrl: './captura-foto.component.html',
  styleUrl: './captura-foto.component.scss',
  host: { '(document:keydown.escape)': 'alEscape()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CapturaFotoComponent implements OnInit {
  readonly deshabilitado = input(false, { transform: booleanAttribute });
  /** Abre la cámara al crearse ("Repetir foto"). */
  readonly iniciarConCamara = input(false, { transform: booleanAttribute });
  readonly archivo = output<File>();
  /** Foto hecha con la cámara de la página (no elegida de archivos): permite "Repetir foto". */
  readonly capturada = output<File>();

  protected readonly layout = inject(LayoutService);
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');
  private readonly disparador = viewChild<ElementRef<HTMLButtonElement>>('disparador');

  protected readonly estado = signal<Estado>('inicial');
  protected readonly fallo = signal<FalloCamara | null>(null);
  protected readonly arrastrando = signal(false);
  /** Hay más de una cámara: se ofrece cambiar. */
  protected readonly variasCamaras = signal(false);
  /** Cámara frontal: la vista se refleja como un espejo (la foto, no). */
  protected readonly frontal = signal(false);
  protected readonly flash = signal(false);
  protected readonly textos = TEXTOS_FALLO;
  protected readonly idAyuda = idUnico('ns-captura-ayuda');
  protected readonly idCamara = idUnico('ns-captura-camara');

  private flujo: MediaStream | null = null;
  private dispositivos: string[] = [];
  private indiceDispositivo = -1;
  /** Lado de la cámara pedido: la trasera primero (en ordenador, la webcam disponible). */
  private lado: 'environment' | 'user' = 'environment';

  constructor() {
    inject(DestroyRef).onDestroy(() => this.liberar());
  }

  ngOnInit(): void {
    if (this.iniciarConCamara()) void this.abrirCamara();
  }

  // ---- Elegir archivo

  protected abrir(selector: HTMLInputElement): void {
    if (this.deshabilitado()) return;
    selector.value = '';
    selector.click();
  }

  protected alCambiar(selector: HTMLInputElement): void {
    const archivo = selector.files?.[0];
    if (archivo) this.archivo.emit(archivo);
  }

  protected alArrastrar(evento: DragEvent, encima: boolean): void {
    if (this.deshabilitado()) return;
    evento.preventDefault();
    this.arrastrando.set(encima);
  }

  protected alSoltar(evento: DragEvent): void {
    evento.preventDefault();
    this.arrastrando.set(false);
    const archivo = evento.dataTransfer?.files?.[0];
    if (archivo && !this.deshabilitado()) this.archivo.emit(archivo);
  }

  // ---- Cámara

  /** "Hacer foto": abre la cámara con getUserMedia o explica por qué no se puede. */
  async abrirCamara(): Promise<void> {
    if (this.deshabilitado() || this.estado() === 'iniciando') return;
    if (!camaraCompatible()) {
      this.mostrarFallo('no-compatible');
      return;
    }
    this.estado.set('iniciando');
    try {
      await this.iniciar({ facingMode: { ideal: this.lado } });
      // Con el permiso concedido, enumerateDevices da todas las cámaras (para "Cambiar cámara").
      const camaras = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
      this.dispositivos = camaras.map((d) => d.deviceId).filter(Boolean);
      this.variasCamaras.set(camaras.length > 1);
      this.indiceDispositivo = this.dispositivos.indexOf(this.pistaActual()?.getSettings().deviceId ?? '');
    } catch (e) {
      this.liberar();
      this.mostrarFallo(motivoFallo(e));
    }
  }

  /** Cambia a la siguiente cámara (trasera ↔ frontal en móvil; la siguiente webcam en ordenador). */
  protected async cambiarCamara(): Promise<void> {
    if (!this.variasCamaras()) return;
    this.lado = this.lado === 'environment' ? 'user' : 'environment';
    const siguiente = this.dispositivos.length
      ? this.dispositivos[(this.indiceDispositivo + 1) % this.dispositivos.length]
      : null;
    this.estado.set('iniciando');
    try {
      await this.iniciar(siguiente ? { deviceId: { exact: siguiente } } : { facingMode: { ideal: this.lado } });
      this.indiceDispositivo = this.dispositivos.indexOf(this.pistaActual()?.getSettings().deviceId ?? '');
    } catch (e) {
      this.liberar();
      this.mostrarFallo(motivoFallo(e));
    }
  }

  /** Dispara: dibuja el fotograma en un canvas, lo convierte en JPEG y lo emite. */
  protected async disparar(): Promise<void> {
    const video = this.video()?.nativeElement;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    this.flash.set(true);
    const blob = await new Promise<Blob | null>((resolver) => canvas.toBlob(resolver, 'image/jpeg', 0.92));
    this.flash.set(false);
    this.cancelar();
    if (!blob) return;
    const hora = new Date().toISOString().slice(11, 19).replace(/:/g, '');
    this.capturada.emit(new File([blob], `plato-${hora}.jpg`, { type: 'image/jpeg', lastModified: Date.now() }));
  }

  /** Cierra la cámara y vuelve al inicio (también con Escape). */
  protected cancelar(): void {
    this.liberar();
    this.estado.set('inicial');
  }

  protected alEscape(): void {
    if (this.estado() === 'camara' || this.estado() === 'iniciando') this.cancelar();
  }

  protected volverAlInicio(): void {
    this.fallo.set(null);
    this.estado.set('inicial');
  }

  private async iniciar(video: MediaTrackConstraints): Promise<void> {
    this.liberar();
    this.flujo = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { ...video, width: { ideal: 1920 }, height: { ideal: 1440 } },
    });
    // Frontal: la que lo dice o, sin facingMode, la webcam de un ordenador (mira al usuario).
    const orientacion = this.pistaActual()?.getSettings().facingMode;
    this.frontal.set(orientacion === 'user' || (!orientacion && !this.layout.esMovil()));
    this.estado.set('camara');
    // El <video> aparece con el estado 'camara': se le asigna el flujo en el siguiente ciclo.
    await new Promise((resolver) => setTimeout(resolver));
    const elemento = this.video()?.nativeElement;
    if (elemento) {
      elemento.srcObject = this.flujo;
      await elemento.play().catch(() => undefined);
    }
    this.disparador()?.nativeElement.focus();
  }

  private pistaActual(): MediaStreamTrack | undefined {
    return this.flujo?.getVideoTracks()[0];
  }

  /** Detiene todas las pistas: la luz de la cámara se apaga. */
  private liberar(): void {
    this.flujo?.getTracks().forEach((pista) => pista.stop());
    this.flujo = null;
    const elemento = this.video()?.nativeElement;
    if (elemento) elemento.srcObject = null;
  }

  private mostrarFallo(motivo: FalloCamara): void {
    this.fallo.set(motivo);
    this.estado.set('error');
  }
}
