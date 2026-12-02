import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import { NsToastService } from '../feedback/toast.service';
import { bloquesChat } from './texto-chat';

export type NsRolChat = 'USUARIO' | 'ASISTENTE';
export type NsEstadoChat = 'enviado' | 'pendiente' | 'error';

/**
 * Mensaje de chat (DESIGN.md §7.15, `ns-chat-message`).
 *
 *   <ns-chat-message rol="ASISTENTE" [contenido]="m.contenido" [datosConsultados]="['Comidas']"
 *                    [valoracion]="m.valoracion" hora="16:42" (valorar)="…" />
 *
 * - Usuario: burbuja verde translúcida a la derecha. Asistente: a lo ancho del hilo, sobre superficie
 *   verdosa, con el isotipo de NutriSport como avatar (oculto en móvil para ganar ancho).
 * - El texto se pinta con bloquesChat (párrafos, saltos de línea, listas y negritas), nunca con
 *   innerHTML: el HTML que pudiera traer el modelo se ve como texto.
 * - Asistente: chips "Datos consultados", y Copiar, 👍 y 👎 (aria-pressed según `valoracion`).
 * - Usuario con `estado` 'error': el texto del error y "Reintentar"; 'pendiente': "Enviando…".
 */
@Component({
  selector: 'ns-chat-message',
  imports: [LucideDynamicIcon],
  template: `
    @if (rol() === 'ASISTENTE') {
      <span class="ns-chat-msg__avatar" aria-hidden="true">
        <img src="marca/logo-mark.svg" alt="" width="18" height="18" />
      </span>
    }
    <div class="ns-chat-msg__columna">
      @if (rol() === 'ASISTENTE') {
        <span class="ns-chat-msg__autor" aria-hidden="true">Asistente NutriSport</span>
      }
      <div class="ns-chat-msg__burbuja">
        <span class="ns-sr-only">{{ rol() === 'ASISTENTE' ? 'Asistente:' : 'Tú:' }}</span>
        @if (datosConsultados().length) {
          <p class="ns-chat-msg__datos">
            <span class="ns-chat-msg__datos-etiqueta">
              <svg lucideIcon="database" [size]="12" aria-hidden="true"></svg>
              <span class="ns-sr-only">Datos consultados:</span>
            </span>
            @for (d of datosConsultados(); track d) {
              <span class="ns-chat-msg__chip">{{ d }}</span>
            }
          </p>
        }
        @for (b of bloques(); track $index) {
          @if (b.tipo === 'parrafo') {
            <p class="ns-chat-msg__parrafo">
              @for (linea of b.lineas; track $index; let ultima = $last) {
                @for (s of linea; track $index) {
                  @if (s.negrita) {
                    <strong>{{ s.texto }}</strong>
                  } @else {
                    {{ s.texto }}
                  }
                }
                @if (!ultima) {
                  <br />
                }
              }
            </p>
          } @else if (b.ordenada) {
            <ol class="ns-chat-msg__lista">
              @for (elemento of b.elementos; track $index) {
                <li>
                  @for (s of elemento; track $index) {
                    @if (s.negrita) {
                      <strong>{{ s.texto }}</strong>
                    } @else {
                      {{ s.texto }}
                    }
                  }
                </li>
              }
            </ol>
          } @else {
            <ul class="ns-chat-msg__lista">
              @for (elemento of b.elementos; track $index) {
                <li>
                  @for (s of elemento; track $index) {
                    @if (s.negrita) {
                      <strong>{{ s.texto }}</strong>
                    } @else {
                      {{ s.texto }}
                    }
                  }
                </li>
              }
            </ul>
          }
        }
      </div>

      <div class="ns-chat-msg__pie">
        @if (estado() === 'pendiente') {
          <span>Enviando…</span>
        } @else if (estado() === 'error') {
          <span class="ns-chat-msg__error" role="alert">
            <svg lucideIcon="circle-exclamation-point" [size]="14" aria-hidden="true"></svg>
            {{ error() || 'No se ha podido enviar.' }}
          </span>
          @if (reintentable()) {
            <button type="button" class="ns-chat-msg__accion ns-chat-msg__accion--texto" (click)="reintentar.emit()">
              <svg lucideIcon="refresh-cw" [size]="14" aria-hidden="true"></svg>
              Reintentar
            </button>
          }
        } @else {
          @if (hora()) {
            <span>{{ hora() }}</span>
          }
          @if (rol() === 'ASISTENTE') {
            <button type="button" class="ns-chat-msg__accion" aria-label="Copiar respuesta" (click)="copiar()">
              <svg lucideIcon="copy" [size]="16" aria-hidden="true"></svg>
            </button>
            @if (valorable()) {
              <button
                type="button"
                class="ns-chat-msg__accion"
                aria-label="Respuesta útil"
                [attr.aria-pressed]="valoracion() === 1"
                (click)="valorar.emit(1)"
              >
                <svg lucideIcon="thumbs-up" [size]="16" aria-hidden="true"></svg>
              </button>
              <button
                type="button"
                class="ns-chat-msg__accion"
                aria-label="Respuesta no útil"
                [attr.aria-pressed]="valoracion() === -1"
                (click)="valorar.emit(-1)"
              >
                <svg lucideIcon="thumbs-down" [size]="16" aria-hidden="true"></svg>
              </button>
            }
          }
        }
      </div>
    </div>
  `,
  styles: `
    @use 'abstracts/breakpoints' as bp;

    :host {
      display: flex;
      gap: var(--ns-space-3);
      align-items: flex-start;
      max-width: 100%;
    }
    :host(.ns-chat-msg--usuario) {
      justify-content: flex-end;
    }
    .ns-chat-msg__avatar {
      display: inline-flex;
      flex: none;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-full);
      background: var(--ns-brand-bg);
      @include bp.down(sm) {
        display: none;
      }
    }
    .ns-chat-msg__columna {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }
    :host(.ns-chat-msg--asistente) .ns-chat-msg__columna {
      flex: 1;
    }
    :host(.ns-chat-msg--usuario) .ns-chat-msg__columna {
      align-items: flex-end;
      max-width: min(560px, 82%);
      @include bp.down(sm) {
        max-width: 90%;
      }
    }
    .ns-chat-msg__autor {
      color: var(--ns-text-tertiary);
      font: 700 0.6875rem/1rem var(--ns-font-body);
      letter-spacing: 0.06em;
      text-transform: uppercase;
      line-height: 32px;
      @include bp.down(sm) {
        line-height: 1rem;
      }
    }
    .ns-chat-msg__burbuja {
      font: 400 0.9375rem/1.625rem var(--ns-font-body);
      overflow-wrap: anywhere;
    }
    // Usuario: burbuja verde translúcida a la derecha, con la esquina de origen más recta.
    :host(.ns-chat-msg--usuario) .ns-chat-msg__burbuja {
      padding: var(--ns-space-3) var(--ns-space-4);
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-lg) var(--ns-radius-lg) var(--ns-radius-xs) var(--ns-radius-lg);
      background: linear-gradient(180deg, rgba(50, 213, 131, 0.2), rgba(11, 154, 93, 0.16));
      color: var(--ns-text);
    }
    // Asistente: superficie verdosa a lo ancho del hilo, sin competir con el texto.
    :host(.ns-chat-msg--asistente) .ns-chat-msg__burbuja {
      padding: var(--ns-space-4) var(--ns-space-5);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-xs) var(--ns-radius-lg) var(--ns-radius-lg) var(--ns-radius-lg);
      background: rgba(9, 34, 23, 0.55);
      color: var(--ns-text);
      @include bp.down(sm) {
        padding: var(--ns-space-3) var(--ns-space-4);
      }
    }
    :host(.ns-chat-msg--pendiente) .ns-chat-msg__burbuja {
      opacity: 0.7;
    }
    :host(.ns-chat-msg--error) .ns-chat-msg__burbuja {
      border-color: var(--ns-error-border);
      background: var(--ns-error-bg);
    }
    .ns-chat-msg__burbuja strong {
      color: var(--ns-text);
      font-weight: 700;
    }
    .ns-chat-msg__parrafo,
    .ns-chat-msg__lista,
    .ns-chat-msg__datos {
      margin: 0;
    }
    .ns-chat-msg__burbuja > * + * {
      margin-top: var(--ns-space-3);
    }
    .ns-chat-msg__lista {
      padding-left: var(--ns-space-5);
      li + li {
        margin-top: 4px;
      }
      li::marker {
        color: var(--ns-brand);
        font-weight: 700;
      }
    }
    .ns-chat-msg__datos {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
      padding-bottom: var(--ns-space-3);
      border-bottom: 1px solid var(--ns-border-tinted);
    }
    .ns-chat-msg__datos-etiqueta {
      display: inline-grid;
      place-items: center;
      width: 22px;
      height: 22px;
      border-radius: var(--ns-radius-full);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
    .ns-chat-msg__chip {
      display: inline-flex;
      align-items: center;
      padding: 1px var(--ns-space-3);
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-full);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
      font: 600 0.75rem/1.25rem var(--ns-font-body);
    }
    .ns-chat-msg__pie {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ns-space-1);
      align-items: center;
      min-height: 28px;
      color: var(--ns-text-tertiary);
      font: 500 0.75rem/1rem var(--ns-font-body);
    }
    :host(.ns-chat-msg--asistente) .ns-chat-msg__pie > span:first-child {
      margin-right: var(--ns-space-1);
    }
    .ns-chat-msg__error {
      display: inline-flex;
      gap: var(--ns-space-1);
      align-items: center;
      color: var(--ns-error);
    }
    .ns-chat-msg__accion {
      display: inline-flex;
      gap: var(--ns-space-1);
      align-items: center;
      justify-content: center;
      min-width: 32px;
      min-height: 32px;
      padding: 0 var(--ns-space-2);
      border: 0;
      border-radius: var(--ns-radius-full);
      background: transparent;
      color: var(--ns-text-tertiary);
      font: inherit;
      cursor: pointer;
      transition:
        background-color var(--ns-duration-fast) var(--ns-ease-out),
        color var(--ns-duration-fast) var(--ns-ease-out);
      &:hover {
        background: var(--ns-brand-bg);
        color: var(--ns-brand);
      }
      &:focus-visible {
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: 1px;
      }
      &[aria-pressed='true'] {
        background: var(--ns-brand-bg);
        color: var(--ns-brand);
      }
    }
    .ns-chat-msg__accion--texto {
      color: var(--ns-brand);
      font-weight: 600;
    }
  `,
  host: {
    '[class]': 'clases()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NsChatMessageComponent {
  private readonly toasts = inject(NsToastService);

  readonly rol = input.required<NsRolChat>();
  readonly contenido = input.required<string>();
  /** Herramientas que consultó el asistente, ya traducidas a texto ("Comidas", "Resumen del día"). */
  readonly datosConsultados = input<readonly string[]>([]);
  readonly valoracion = input<1 | -1 | null>(null);
  /** Hora ya formateada ("16:42"). */
  readonly hora = input<string | null>(null);
  readonly estado = input<NsEstadoChat>('enviado');
  readonly error = input<string | null>(null);
  /** Si se muestra "Reintentar" con el error. */
  readonly reintentable = input(true);
  /** Si se muestran 👍/👎 (solo respuestas guardadas del asistente). */
  readonly valorable = input(true);

  readonly valorar = output<1 | -1>();
  readonly reintentar = output<void>();

  protected readonly bloques = computed(() => bloquesChat(this.contenido()));
  protected readonly clases = computed(
    () =>
      `ns-chat-msg ns-chat-msg--${this.rol() === 'USUARIO' ? 'usuario' : 'asistente'} ns-chat-msg--${this.estado()}`,
  );

  protected async copiar(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.contenido());
      this.toasts.exito('Respuesta copiada');
    } catch {
      this.toasts.error('No se ha podido copiar', 'Selecciona el texto y cópialo a mano.');
    }
  }
}
