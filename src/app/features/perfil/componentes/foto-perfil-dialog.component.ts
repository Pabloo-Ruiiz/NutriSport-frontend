import { DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import { iniciales } from '@core/layout/navegacion';
import { AuthService } from '@core/services/auth.service';
import { aApiError } from '@core/util/api-error';
import { FotoPerfilService } from '@core/services/foto-perfil.service';
import { archivoACuadrado, motivoFotoNoValida, recortarCuadrado } from '@core/util/foto-perfil';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import { NsPanelMarcaComponent } from '@shared/ui/overlay/panel-marca.component';

type Vista = 'opciones' | 'camara' | 'previa';

function detener(flujo: MediaStream | null): void {
  flujo?.getTracks().forEach((pista) => pista.stop());
}

function mensajeDeCamara(error: unknown): string {
  return error instanceof DOMException && error.name === 'NotAllowedError'
    ? 'No has dado permiso para usar la cámara. Actívalo en el navegador o elige una foto de la galería.'
    : 'No hemos podido acceder a la cámara. Prueba a elegir una foto de la galería.';
}

/**
 * Foto de perfil (DESIGN.md «Mi perfil»), en el panel de marca: la foto actual (o las iniciales) y
 * tres opciones —elegir de la galería, hacer una foto con la cámara y eliminar la actual—. La foto
 * elegida se recorta en cuadrado y se ve en una vista previa antes de guardarla.
 *
 * - Cámara: getUserMedia con vista en directo (en espejo, como un selfie). Sin getUserMedia (p. ej.
 *   sin HTTPS), la cámara nativa del móvil con <input capture>.
 * - Se guarda en el servidor (FotoPerfilService, PUT /cuenta/foto): se ve en cualquier dispositivo y
 *   la ven también los administradores. Si falla, el panel sigue abierto con el error.
 *
 *   dialogos.open(FotoPerfilDialogComponent, { titulo: 'Foto de perfil', size: 'sm' });
 */
@Component({
  selector: 'app-foto-perfil-dialog',
  imports: [LucideDynamicIcon, NsAlertComponent, NsButtonComponent, NsPanelMarcaComponent],
  template: `
    <ns-panel-marca icono="camera" overline="Tu perfil" subtitulo="Se verá en tu perfil y en el menú de tu cuenta.">
      <div class="ns-fp">
        @if (error(); as error) {
          <ns-alert type="error">{{ error }}</ns-alert>
        }

        @switch (vista()) {
          @case ('opciones') {
            <div class="ns-fp__actual">
              <span class="ns-fp__circulo" aria-hidden="true">
                @if (foto(); as f) {
                  <img class="ns-avatar-foto" [src]="f" alt="" />
                } @else {
                  {{ iniciales() }}
                }
              </span>
              <p class="ns-fp__estado">
                {{ foto() ? 'Tu foto actual' : 'Aún no tienes foto: se muestran tus iniciales' }}
              </p>
            </div>

            <div class="ns-fp__opciones">
              <button type="button" class="ns-fp__opcion" (click)="galeria.click()">
                <span class="ns-fp__opcion-icono" aria-hidden="true"><svg lucideIcon="image" [size]="20"></svg></span>
                <span class="ns-fp__opcion-textos">
                  <strong>Elegir de la galería</strong>
                  <span>JPG, PNG o WebP de hasta 15 MB</span>
                </span>
              </button>
              <button type="button" class="ns-fp__opcion" (click)="usarCamara()">
                <span class="ns-fp__opcion-icono" aria-hidden="true"><svg lucideIcon="camera" [size]="20"></svg></span>
                <span class="ns-fp__opcion-textos">
                  <strong>Hacer una foto</strong>
                  <span>Con la cámara de este dispositivo</span>
                </span>
              </button>
              @if (foto()) {
                <button
                  type="button"
                  class="ns-fp__opcion ns-fp__opcion--peligro"
                  [disabled]="guardando()"
                  (click)="eliminar()"
                >
                  <span class="ns-fp__opcion-icono" aria-hidden="true"><svg lucideIcon="trash" [size]="20"></svg></span>
                  <span class="ns-fp__opcion-textos">
                    <strong>Eliminar la foto</strong>
                    <span>Volverán a mostrarse tus iniciales</span>
                  </span>
                </button>
              }
            </div>
          }

          @case ('camara') {
            @if (errorCamara(); as error) {
              <ns-alert type="warning" titulo="Sin acceso a la cámara">{{ error }}</ns-alert>
            } @else {
              <div class="ns-fp__visor">
                <video
                  #video
                  autoplay
                  muted
                  playsinline
                  [srcObject]="flujo()"
                  (loadedmetadata)="camaraLista.set(true)"
                ></video>
                <span class="ns-fp__guia" aria-hidden="true"></span>
                @if (!camaraLista()) {
                  <p class="ns-fp__cargando">Abriendo la cámara…</p>
                }
              </div>
            }
          }

          @case ('previa') {
            <div class="ns-fp__actual">
              <span class="ns-fp__circulo ns-fp__circulo--grande" aria-hidden="true">
                <img class="ns-avatar-foto" [src]="nueva()" alt="" />
              </span>
              <p class="ns-fp__estado">Así se verá tu foto de perfil.</p>
            </div>
          }
        }

        <p class="ns-fp__nota">
          <svg lucideIcon="lock" [size]="12" aria-hidden="true"></svg>
          La verás en todos tus dispositivos. También la ve el equipo de administración de NutriSport.
        </p>
      </div>

      <!-- Un único nodo proyectado al pie (ngProjectAs): dentro de @switch, varios botones sueltos no
           llegarían a la ranura [nsPanelPie]. -->
      <ng-container ngProjectAs="[nsPanelPie]">
        @switch (vista()) {
          @case ('opciones') {
            <button nsButton type="button" variant="secondary" (click)="ref.close()">Cerrar</button>
          }
          @case ('camara') {
            <button nsButton type="button" variant="secondary" (click)="volver()">Volver</button>
            @if (!errorCamara()) {
              <button nsButton type="button" icon="camera" [disabled]="!camaraLista()" (click)="capturar()">
                Hacer foto
              </button>
            }
          }
          @case ('previa') {
            <button nsButton type="button" variant="secondary" icon="refresh-cw" (click)="volver()">Elegir otra</button>
            <button nsButton type="button" icon="check" [loading]="guardando()" (click)="guardar()">
              Guardar foto
            </button>
          }
        }
      </ng-container>

      <input #galeria type="file" accept="image/*" hidden (change)="alElegirArchivo($event)" />
      <input #camaraNativa type="file" accept="image/*" capture="user" hidden (change)="alElegirArchivo($event)" />
    </ns-panel-marca>
  `,
  styles: `
    .ns-fp {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-4);
    }
    .ns-fp__actual {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--ns-space-3);
      padding: var(--ns-space-2) 0;
    }
    .ns-fp__circulo {
      display: grid;
      place-items: center;
      width: 112px;
      height: 112px;
      overflow: hidden;
      border: 2px solid var(--ns-brand);
      border-radius: var(--ns-radius-full);
      background: radial-gradient(circle at 30% 25%, var(--ns-leaf), var(--ns-action-primary) 70%);
      box-shadow: 0 0 0 8px var(--ns-brand-bg);
      color: var(--ns-text-inverse);
      font: 800 2rem/1 var(--ns-font-display);
    }
    .ns-fp__circulo--grande {
      width: 160px;
      height: 160px;
    }
    .ns-fp__estado {
      margin: 0;
      color: var(--ns-text-secondary);
      font-size: 0.875rem;
      text-align: center;
    }
    .ns-fp__opciones {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-2);
    }
    .ns-fp__opcion {
      display: flex;
      align-items: center;
      gap: var(--ns-space-3);
      min-height: 60px;
      padding: var(--ns-space-3);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      background: rgba(9, 34, 23, 0.55);
      color: var(--ns-text);
      text-align: left;
      cursor: pointer;
      transition:
        border-color var(--ns-duration-fast) var(--ns-ease-out),
        background-color var(--ns-duration-fast) var(--ns-ease-out);
      &:hover {
        border-color: var(--ns-brand-border);
        background: var(--ns-brand-bg);
      }
      &:focus-visible {
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: 2px;
      }
    }
    .ns-fp__opcion-icono {
      display: grid;
      flex-shrink: 0;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: var(--ns-radius-md);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
    .ns-fp__opcion-textos {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      strong {
        font: 600 0.9375rem/1.25rem var(--ns-font-body);
      }
      span {
        color: var(--ns-text-tertiary);
        font: 500 0.75rem/1rem var(--ns-font-body);
      }
    }
    .ns-fp__opcion--peligro {
      &:hover {
        border-color: var(--ns-error-border);
        background: var(--ns-error-bg);
      }
      .ns-fp__opcion-icono {
        background: var(--ns-error-bg);
        color: var(--ns-error);
      }
      strong {
        color: var(--ns-error);
      }
    }
    // Visor cuadrado con guía circular: lo que queda dentro del círculo es la foto.
    .ns-fp__visor {
      position: relative;
      overflow: hidden;
      aspect-ratio: 1;
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-lg);
      background: var(--ns-carbon);
      video {
        width: 100%;
        height: 100%;
        object-fit: cover;
        transform: scaleX(-1);
      }
    }
    .ns-fp__guia {
      position: absolute;
      inset: 8%;
      border: 2px dashed rgba(255, 255, 255, 0.7);
      border-radius: var(--ns-radius-full);
      box-shadow: 0 0 0 999px rgba(5, 13, 10, 0.45);
      pointer-events: none;
    }
    .ns-fp__cargando {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      margin: 0;
      color: var(--ns-text-secondary);
      font-size: 0.875rem;
    }
    .ns-fp__nota {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      color: var(--ns-text-tertiary);
      font-size: 0.75rem;
      line-height: 1rem;
      svg {
        flex-shrink: 0;
        color: var(--ns-brand);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FotoPerfilDialogComponent {
  protected readonly ref = inject<DialogRef<void>>(DialogRef);
  private readonly fotos = inject(FotoPerfilService);
  private readonly auth = inject(AuthService);
  private readonly toasts = inject(NsToastService);

  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');
  private readonly camaraNativa = viewChild.required<ElementRef<HTMLInputElement>>('camaraNativa');

  protected readonly foto = this.fotos.foto;
  protected readonly iniciales = computed(() => iniciales(this.auth.cuenta()?.nombre));
  protected readonly vista = signal<Vista>('opciones');
  protected readonly nueva = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly flujo = signal<MediaStream | null>(null);
  protected readonly camaraLista = signal(false);
  protected readonly errorCamara = signal<string | null>(null);
  /** Guardando o borrando en el servidor. */
  protected readonly guardando = signal(false);

  /** Si se sale mientras el navegador pide permiso, la cámara concedida después debe apagarse. */
  private peticionCamara = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.apagarCamara());
  }

  protected async alElegirArchivo(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    entrada.value = ''; // permite volver a elegir el mismo archivo
    if (!archivo) return;

    this.error.set(null);
    const motivo = motivoFotoNoValida(archivo);
    if (motivo) {
      this.error.set(motivo);
      return;
    }
    try {
      this.mostrarPrevia(await archivoACuadrado(archivo));
    } catch {
      this.error.set('No hemos podido leer la imagen. Prueba con otra foto.');
    }
  }

  /** Sin getUserMedia (por ejemplo, en una página sin HTTPS) se usa la cámara nativa del móvil. */
  protected async usarCamara(): Promise<void> {
    this.error.set(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      this.camaraNativa().nativeElement.click();
      return;
    }
    this.vista.set('camara');
    this.errorCamara.set(null);
    const peticion = ++this.peticionCamara;
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      if (peticion === this.peticionCamara) this.flujo.set(flujo);
      else detener(flujo);
    } catch (e) {
      if (peticion === this.peticionCamara) this.errorCamara.set(mensajeDeCamara(e));
    }
  }

  protected capturar(): void {
    const video = this.video()?.nativeElement;
    if (!video) return;
    try {
      this.mostrarPrevia(recortarCuadrado(video, video.videoWidth, video.videoHeight, true));
    } catch {
      this.error.set('No hemos podido hacer la foto. Prueba a elegir una de la galería.');
    }
  }

  protected volver(): void {
    this.apagarCamara();
    this.nueva.set(null);
    this.vista.set('opciones');
  }

  protected async guardar(): Promise<void> {
    const nueva = this.nueva();
    if (!nueva || this.guardando()) return;
    this.guardando.set(true);
    this.error.set(null);
    try {
      await this.fotos.guardar(nueva);
      this.toasts.exito('Foto de perfil actualizada');
      this.ref.close();
    } catch (e) {
      this.error.set(aApiError(e).errores[0]?.mensaje ?? 'No se ha podido guardar la foto. Inténtalo de nuevo.');
    } finally {
      this.guardando.set(false);
    }
  }

  protected async eliminar(): Promise<void> {
    if (this.guardando()) return;
    this.guardando.set(true);
    this.error.set(null);
    try {
      await this.fotos.eliminar();
      this.toasts.exito('Foto de perfil eliminada');
      this.ref.close();
    } catch {
      this.error.set('No se ha podido eliminar la foto. Inténtalo de nuevo.');
    } finally {
      this.guardando.set(false);
    }
  }

  private mostrarPrevia(foto: string): void {
    this.apagarCamara();
    this.nueva.set(foto);
    this.vista.set('previa');
  }

  private apagarCamara(): void {
    this.peticionCamara++;
    detener(this.flujo());
    this.flujo.set(null);
    this.camaraLista.set(false);
  }
}
