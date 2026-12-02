import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  afterRenderEffect,
  computed,
  input,
  model,
  numberAttribute,
  output,
  viewChild,
} from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import { idUnico } from '../form/control-campo';

/** Alto máximo del campo antes de hacer scroll (px). */
const ALTO_MAXIMO = 200;

/**
 * Compositor de chat (DESIGN.md «Asistente IA», `ns-chat-composer`): sugerencias en una rejilla de
 * tarjetas iguales y una caja compacta de una fila: campo multilínea que crece con el texto (hasta
 * 200 px), contador de caracteres (solo con texto) y botón enviar (verde).
 *
 *   <ns-chat-composer [(texto)]="borrador" [sugerencias]="sugerencias()" [enviando]="enviando()"
 *                     (enviar)="enviar($event)" />
 *
 * - Enter envía; Mayús+Enter salta de línea (y Enter mientras se compone un carácter con IME no envía).
 * - Al pulsar una sugerencia se envía directamente.
 * - Con `deshabilitado` no se puede escribir ni enviar (p. ej. email sin verificar).
 * - Al enviar vacía el campo; quien lo usa decide qué hacer con el texto emitido.
 */
@Component({
  selector: 'ns-chat-composer',
  imports: [LucideDynamicIcon],
  template: `
    @if (sugerencias().length && !texto() && !deshabilitado()) {
      <ul class="ns-composer__sugerencias" role="list" aria-label="Preguntas sugeridas">
        @for (s of sugerencias(); track s) {
          <li>
            <button type="button" class="ns-composer__chip" [disabled]="enviando()" (click)="enviarSugerencia(s)">
              <span class="ns-composer__chip-icono" aria-hidden="true">
                <svg lucideIcon="sparkles" [size]="14"></svg>
              </span>
              <span class="ns-composer__chip-texto">{{ s }}</span>
              <svg class="ns-composer__chip-flecha" lucideIcon="arrow-up" [size]="14" aria-hidden="true"></svg>
            </button>
          </li>
        }
      </ul>
    }
    <div
      class="ns-composer__caja"
      [class.ns-composer__caja--deshabilitada]="deshabilitado()"
      [class.ns-composer__caja--enviando]="enviando()"
    >
      <label class="ns-sr-only" [for]="idCampo">{{ etiqueta() }}</label>
      <textarea
        #campo
        class="ns-composer__campo"
        rows="1"
        [id]="idCampo"
        [attr.maxlength]="max()"
        [placeholder]="placeholder()"
        [disabled]="deshabilitado()"
        [value]="texto()"
        [attr.aria-describedby]="idContador"
        (input)="escribir($event)"
        (keydown.enter)="alPulsarEnter($event)"
      ></textarea>
      <div class="ns-composer__barra">
        <p
          class="ns-composer__contador"
          [id]="idContador"
          [class.ns-composer__contador--limite]="cerca()"
          [class.ns-composer__contador--vacio]="!longitud()"
        >
          <span class="ns-sr-only">Caracteres: </span>{{ longitud() }} / {{ max() }}
        </p>
        <button
          type="button"
          class="ns-composer__enviar"
          aria-label="Enviar mensaje"
          [disabled]="!puedeEnviar()"
          (click)="enviarTexto()"
        >
          <svg lucideIcon="arrow-up" [size]="18" aria-hidden="true"></svg>
        </button>
      </div>
    </div>
  `,
  styles: `
    @use 'abstracts/breakpoints' as bp;

    :host {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-2);
    }

    /* ---------- Sugerencias: rejilla de tarjetas iguales ---------- */
    .ns-composer__sugerencias {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--ns-space-2);
      margin: 0;
      padding: 0;
      list-style: none;
      // Con un número impar, la última ocupa la fila entera: la rejilla queda simétrica.
      > li:last-child:nth-child(odd) {
        grid-column: 1 / -1;
      }
      @include bp.down(sm) {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .ns-composer__chip {
      display: flex;
      gap: var(--ns-space-3);
      align-items: center;
      width: 100%;
      height: 100%;
      min-height: 44px;
      padding: 6px var(--ns-space-3);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      background: rgba(9, 34, 23, 0.6);
      color: var(--ns-text-secondary);
      font: 500 0.8125rem/1.125rem var(--ns-font-body);
      text-align: left;
      cursor: pointer;
      transition:
        border-color var(--ns-duration-fast) var(--ns-ease-out),
        background-color var(--ns-duration-fast) var(--ns-ease-out),
        color var(--ns-duration-fast) var(--ns-ease-out);
      &:hover:not(:disabled) {
        border-color: var(--ns-brand-border);
        background: var(--ns-brand-bg);
        color: var(--ns-text);
        .ns-composer__chip-flecha {
          opacity: 1;
        }
      }
      &:focus-visible {
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: 2px;
      }
      &:disabled {
        opacity: 0.6;
        cursor: default;
      }
      @include bp.down(sm) {
        min-height: 44px;
      }
    }
    .ns-composer__chip-icono {
      display: grid;
      flex: none;
      place-items: center;
      width: 28px;
      height: 28px;
      border-radius: var(--ns-radius-full);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
    // Dos líneas como máximo: ninguna sugerencia desborda su tarjeta.
    .ns-composer__chip-texto {
      display: -webkit-box;
      flex: 1;
      min-width: 0;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
    }
    .ns-composer__chip-flecha {
      flex: none;
      color: var(--ns-brand);
      opacity: 0.45;
      transform: rotate(45deg);
      transition: opacity var(--ns-duration-fast) var(--ns-ease-out);
    }

    /* ---------- Caja de escritura: una sola fila compacta (≈ 48 px) ---------- */
    .ns-composer__caja {
      display: flex;
      gap: var(--ns-space-2);
      align-items: flex-end;
      padding: 5px 5px 5px var(--ns-space-4);
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-xl);
      background: var(--ns-brand-surface-raised);
      transition:
        border-color var(--ns-duration-fast) var(--ns-ease-out),
        box-shadow var(--ns-duration-fast) var(--ns-ease-out);
      &:focus-within {
        border-color: var(--ns-brand);
        box-shadow: 0 0 0 3px var(--ns-brand-bg);
      }
    }
    .ns-composer__caja--deshabilitada {
      border-color: var(--ns-border-tinted);
      background: var(--ns-surface-muted);
      opacity: 0.75;
    }
    .ns-composer__campo {
      box-sizing: border-box;
      flex: 1;
      min-width: 0;
      max-height: 200px; // ALTO_MAXIMO
      padding: 6px 0;
      border: 0;
      background: transparent;
      color: var(--ns-text);
      font: 400 0.9375rem/1.5rem var(--ns-font-body);
      resize: none;
      scrollbar-width: thin;
      scrollbar-color: var(--ns-brand-border) transparent;
      &:focus {
        outline: none;
      }
      &::placeholder {
        color: var(--ns-text-tertiary);
      }
      &:disabled {
        cursor: not-allowed;
      }
      // 16 px en móvil: iOS no hace zoom al enfocar.
      @include bp.down(md) {
        font-size: 1rem;
      }
    }
    .ns-composer__barra {
      display: flex;
      flex: none;
      gap: var(--ns-space-2);
      align-items: center;
    }
    .ns-composer__enviar {
      display: inline-flex;
      flex: none;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      border: 0;
      border-radius: var(--ns-radius-full);
      background: var(--ns-brand);
      color: var(--ns-brand-surface);
      cursor: pointer;
      transition:
        background-color var(--ns-duration-fast) var(--ns-ease-out),
        transform var(--ns-duration-fast) var(--ns-ease-out);
      &:hover:not(:disabled) {
        background: var(--ns-success);
      }
      &:active:not(:disabled) {
        transform: scale(0.94);
      }
      &:focus-visible {
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: 2px;
      }
      &:disabled {
        background: var(--ns-surface-sunken);
        color: var(--ns-text-tertiary);
        cursor: default;
      }
      @include bp.down(md) {
        width: 40px;
        height: 40px;
      }
    }
    .ns-composer__caja--enviando .ns-composer__enviar {
      animation: ns-composer-latido 1.2s infinite ease-in-out;
    }
    @keyframes ns-composer-latido {
      50% {
        opacity: 0.5;
      }
    }
    .ns-composer__contador {
      flex: none;
      margin: 0;
      color: var(--ns-text-tertiary);
      font: 500 0.75rem/1rem var(--ns-font-body);
      font-variant-numeric: tabular-nums;
    }
    .ns-composer__contador--limite {
      color: var(--ns-warning);
    }
    // Sin texto, el contador no se ve (sigue en el DOM para aria-describedby).
    .ns-composer__contador--vacio {
      display: none;
    }
    @media (prefers-reduced-motion: reduce) {
      .ns-composer__caja--enviando .ns-composer__enviar {
        animation: none;
      }
      .ns-composer__chip-flecha {
        transition: none;
      }
    }
  `,
  host: { class: 'ns-composer' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NsChatComposerComponent {
  /** Texto del campo (con [(texto)] para dejar un borrador). */
  readonly texto = model('');
  readonly sugerencias = input<readonly string[]>([]);
  readonly enviando = input(false, { transform: booleanAttribute });
  readonly deshabilitado = input(false, { transform: booleanAttribute });
  readonly max = input(2000, { transform: numberAttribute });
  readonly placeholder = input('Pregunta sobre tus comidas, tu plan o tu progreso…');
  readonly etiqueta = input('Mensaje para el asistente');
  readonly enviar = output<string>();

  protected readonly idCampo = idUnico('ns-composer');
  protected readonly idContador = idUnico('ns-composer-contador');
  private readonly campo = viewChild.required<ElementRef<HTMLTextAreaElement>>('campo');

  protected readonly longitud = computed(() => this.texto().length);
  protected readonly cerca = computed(() => this.longitud() > this.max() * 0.9);
  protected readonly puedeEnviar = computed(
    () => !this.deshabilitado() && !this.enviando() && !!this.texto().trim() && this.longitud() <= this.max(),
  );

  constructor() {
    // El alto sigue al texto, también cuando cambia desde fuera (borrador) o se vacía al enviar.
    afterRenderEffect(() => {
      this.texto();
      this.ajustarAlto();
    });
  }

  /** Pone el foco en el campo (p. ej. al abrir el chat con un borrador). */
  enfocar(): void {
    this.campo().nativeElement.focus();
  }

  protected escribir(evento: Event): void {
    this.texto.set((evento.target as HTMLTextAreaElement).value);
  }

  protected alPulsarEnter(evento: Event): void {
    const tecla = evento as KeyboardEvent;
    if (tecla.shiftKey || tecla.isComposing) return;
    evento.preventDefault();
    this.enviarTexto();
  }

  protected enviarTexto(): void {
    if (!this.puedeEnviar()) return;
    this.enviar.emit(this.texto().trim());
    this.texto.set('');
  }

  protected enviarSugerencia(sugerencia: string): void {
    if (this.deshabilitado() || this.enviando()) return;
    this.enviar.emit(sugerencia);
  }

  private ajustarAlto(): void {
    const el = this.campo().nativeElement;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, ALTO_MAXIMO)}px`;
  }
}
