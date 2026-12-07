import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { LucideDynamicIcon } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';

import { AsistenteService, MAX_CARACTERES_MENSAJE } from '@core/services/asistente.service';
import { AuthService } from '@core/services/auth.service';
import { aApiError } from '@core/util/api-error';
import { EsperaLimite } from '@core/util/espera-limite';
import { formatearFecha } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsChatComposerComponent } from '@shared/ui/chat/chat-composer.component';
import { NsChatMessageComponent } from '@shared/ui/chat/chat-message.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsSkeletonComponent } from '@shared/ui/feedback/skeleton.component';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import { datosConsultados, tituloConversacion } from '../asistente';
import { AsistenteStore, LIMITE_MENSAJES_DIA, type MensajeVista } from '../asistente.store';

/** Lo que sabe hacer el asistente (estado inicial): tres tarjetas iguales. */
const CAPACIDADES = [
  { icono: 'utensils', titulo: 'Tus comidas', texto: 'Qué has comido y cómo vas con tus objetivos' },
  { icono: 'dumbbell', titulo: 'Tu actividad', texto: 'Entrenamientos, gasto y cómo comer en torno a ellos' },
  { icono: 'chart-column', titulo: 'Tu progreso', texto: 'Tendencias de las últimas semanas y qué ajustar' },
] as const;

/** Lo mismo para una cuenta de administración: el asistente del panel, nunca datos de salud. */
const CAPACIDADES_ADMIN = [
  { icono: 'library', titulo: 'Catálogo', texto: 'Alimentos, alérgenos sin revisar, categorías y recetas' },
  { icono: 'users', titulo: 'Usuarios', texto: 'Cuentas por estado y rol, bloqueos y permisos' },
  { icono: 'circle-question-mark', titulo: 'Cómo se hace', texto: 'Pasos y reglas de cada tarea del panel' },
] as const;

/**
 * Conversación con el asistente (DESIGN.md «Asistente IA», columna central): cabecera con la marca
 * y el estado, hilo de mensajes centrado a ancho de lectura, "Escribiendo…" mientras se espera la
 * respuesta, y un pie fijo con el compositor y el aviso orientativo.
 *
 * - Accesibilidad (§10): la respuesta completa se anuncia en una región aria-live="polite" (no los
 *   mensajes del historial al abrir una conversación) y el scroll baja al último mensaje.
 * - 403 EMAIL_NO_VERIFICADO (o la cuenta sin verificar): compositor desactivado con "Verifica tu
 *   email" y "Reenviar". 429: "Has llegado al límite de 50 mensajes de hoy" con la espera, y el
 *   compositor desactivado mientras dure. 503: el mensaje queda con "Reintentar".
 * - En una conversación vacía, las preguntas de GET /asistente/sugerencias en el compositor.
 * - Cuenta de administración: el backend responde como asistente del panel (catálogo, usuarios y
 *   cómo se hace cada tarea, sin datos de salud); aquí cambian los textos y las capacidades.
 */
@Component({
  selector: 'app-chat',
  imports: [
    LucideDynamicIcon,
    NsAlertComponent,
    NsButtonComponent,
    NsChatComposerComponent,
    NsChatMessageComponent,
    NsSkeletonComponent,
  ],
  template: `
    <img class="ns-chat__marca-agua" src="marca/logo-watermark.svg" alt="" aria-hidden="true" />

    <header class="ns-chat__cabecera">
      @if (botonLista()) {
        <button type="button" class="ns-chat__icono-boton" aria-label="Ver el historial" (click)="abrirLista.emit()">
          <svg lucideIcon="history" [size]="20" aria-hidden="true"></svg>
        </button>
      }
      <span class="ns-chat__avatar" aria-hidden="true">
        <img src="marca/logo-mark.svg" alt="" width="24" height="24" />
      </span>
      <div class="ns-chat__nombre">
        <h2 class="ns-chat__titulo">Asistente NutriSport</h2>
        <p class="ns-chat__estado" [class.ns-chat__estado--escribiendo]="store.enviando()">
          <span class="ns-chat__punto" aria-hidden="true"></span>
          @if (store.enviando()) {
            Escribiendo…
          } @else {
            <span class="ns-chat__estado-texto">{{
              esAdmin() ? 'Asistente del panel de administración' : 'Conectado a tus datos'
            }}</span>
            <span class="ns-chat__estado-conv">· {{ titulo() }}</span>
          }
        </p>
      </div>
      <div class="ns-chat__acciones">
        @if (botonLista() && !nueva()) {
          <button
            type="button"
            class="ns-chat__icono-boton"
            aria-label="Nueva conversación"
            (click)="nuevaConversacion.emit()"
          >
            <svg lucideIcon="square-pen" [size]="20" aria-hidden="true"></svg>
          </button>
        }
        @if (botonContexto()) {
          <button
            type="button"
            class="ns-chat__icono-boton ns-chat__icono-boton--marca"
            aria-label="Ver el contexto de hoy"
            (click)="abrirContexto.emit()"
          >
            <svg lucideIcon="chart-column" [size]="18" aria-hidden="true"></svg>
            <span class="ns-chat__boton-texto">Contexto</span>
          </button>
        }
      </div>
    </header>

    <div class="ns-chat__mensajes" #mensajes tabindex="0" role="region" aria-label="Mensajes de la conversación">
      <div class="ns-chat__hilo">
        @if (store.cargando()) {
          <div class="ns-chat__cargando" aria-busy="true" aria-label="Cargando la conversación">
            <ns-skeleton class="ns-chat__esqueleto-usuario" shape="rect" height="48px" width="55%" />
            <ns-skeleton shape="rect" height="132px" width="82%" />
            <ns-skeleton class="ns-chat__esqueleto-usuario" shape="rect" height="48px" width="40%" />
            <ns-skeleton shape="rect" height="96px" width="70%" />
          </div>
        } @else if (store.error() && store.vacia()) {
          <div class="ns-chat__estado-error">
            <span class="ns-chat__estado-icono" aria-hidden="true"><svg lucideIcon="cloud-off" [size]="26"></svg></span>
            <ns-alert type="error" titulo="No hemos podido cargar la conversación">{{ store.error() }}</ns-alert>
          </div>
        } @else if (store.vacia()) {
          <div class="ns-chat__bienvenida">
            <span class="ns-chat__logo" aria-hidden="true">
              <img src="marca/logo-mark.svg" alt="" width="40" height="40" />
            </span>
            <p class="ns-chat__bienvenida-titulo">
              @if (nombre(); as n) {
                Hola, {{ n }}.<br />
              }
              ¿En qué te ayudo hoy?
            </p>
            <p class="ns-chat__bienvenida-texto">
              @if (esAdmin()) {
                Pregunta sobre el catálogo, los usuarios o cómo hacer una tarea del panel. Nunca veo datos de salud de
                nadie.
              } @else {
                Pregunta sobre tus comidas, tu plan o tu progreso: consulto tus datos para responder.
              }
            </p>
            <ul class="ns-chat__capacidades" role="list">
              @for (c of capacidades(); track c.titulo) {
                <li class="ns-chat__capacidad">
                  <span class="ns-chat__capacidad-icono" aria-hidden="true">
                    <svg [lucideIcon]="c.icono" [size]="18"></svg>
                  </span>
                  <strong>{{ c.titulo }}</strong>
                  <span>{{ c.texto }}</span>
                </li>
              }
            </ul>
          </div>
        } @else {
          <ol class="ns-chat__lista" role="list">
            @for (m of store.mensajes(); track m.id) {
              <li>
                <ns-chat-message
                  [rol]="m.rol === 'USUARIO' ? 'USUARIO' : 'ASISTENTE'"
                  [contenido]="m.contenido"
                  [datosConsultados]="datos(m)"
                  [valoracion]="m.valoracion"
                  [hora]="hora(m)"
                  [estado]="m.estado"
                  [error]="m.error"
                  [reintentable]="!bloqueadoPorEmail()"
                  (valorar)="valorar(m, $event)"
                  (reintentar)="store.reintentar(m.id)"
                />
              </li>
            }
          </ol>
          @if (store.enviando()) {
            <div class="ns-chat__escribiendo" aria-hidden="true">
              <span class="ns-chat__escribiendo-avatar">
                <img src="marca/logo-mark.svg" alt="" width="18" height="18" />
              </span>
              <p class="ns-chat__escribiendo-burbuja">
                <span class="ns-chat__puntos"><span></span><span></span><span></span></span>
                Escribiendo…
              </p>
            </div>
          }
        }
      </div>
    </div>

    <!-- Siempre en el DOM: una región aria-live solo se anuncia si ya existía antes del cambio. -->
    <p class="ns-sr-only" aria-live="polite">{{ anuncio() }}</p>

    <div class="ns-chat__pie">
      <div class="ns-chat__pie-interior">
        @if (bloqueadoPorEmail()) {
          <ns-alert type="warning" titulo="Verifica tu email">
            El asistente solo está disponible con el email verificado.
            @if (esperaCorreo.mensaje(); as mensaje) {
              {{ mensaje }}
            }
            <button
              nsAlertAcciones
              nsButton
              type="button"
              variant="secondary"
              size="sm"
              icon="mail-check"
              [loading]="reenviando()"
              [disabled]="esperaCorreo.activa()"
              (click)="reenviarCorreo()"
            >
              Reenviar
            </button>
          </ns-alert>
        } @else if (esperaLimite.mensaje(); as mensaje) {
          <ns-alert type="warning" [titulo]="'Has llegado al límite de ' + limite + ' mensajes de hoy'">
            {{ mensaje }}
          </ns-alert>
        }
        <ns-chat-composer
          [(texto)]="borrador"
          [sugerencias]="sugerencias()"
          [enviando]="store.enviando()"
          [deshabilitado]="bloqueadoPorEmail() || esperaLimite.activa()"
          [max]="max"
          (enviar)="enviar($event)"
        />
      </div>
    </div>
  `,
  styles: `
    @use 'abstracts/breakpoints' as bp;

    :host {
      position: relative;
      isolation: isolate;
      display: flex;
      flex-direction: column;
      min-height: 0;
    }
    p,
    h2 {
      margin: 0;
    }

    /* ---------- Marca de agua ---------- */
    .ns-chat__marca-agua {
      position: absolute;
      z-index: -1;
      top: 50%;
      left: 50%;
      width: min(420px, 70%);
      opacity: 0.035;
      transform: translate(-50%, -50%);
      pointer-events: none;
      user-select: none;
    }

    /* ---------- Cabecera ---------- */
    .ns-chat__cabecera {
      display: flex;
      flex: none;
      gap: var(--ns-space-3);
      align-items: center;
      min-height: 64px;
      padding: var(--ns-space-3) var(--ns-space-5);
      border-bottom: 1px solid var(--ns-border-tinted);
      background: rgba(5, 13, 10, 0.55);
      backdrop-filter: var(--ns-blur);
      @include bp.down(md) {
        min-height: 64px;
        padding: var(--ns-space-2) var(--ns-space-3);
        gap: var(--ns-space-2);
      }
    }
    .ns-chat__avatar {
      display: grid;
      flex: none;
      place-items: center;
      width: 44px;
      height: 44px;
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-lg);
      background: var(--ns-brand-bg);
      @include bp.down(md) {
        width: 40px;
        height: 40px;
      }
    }
    .ns-chat__nombre {
      flex: 1;
      min-width: 0;
    }
    .ns-chat__titulo {
      overflow: hidden;
      color: var(--ns-text);
      font: 700 1rem/1.375rem var(--ns-font-display);
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .ns-chat__estado {
      display: flex;
      gap: 6px;
      align-items: center;
      min-width: 0;
      color: var(--ns-brand);
      font: 500 0.75rem/1.125rem var(--ns-font-body);
      white-space: nowrap;
    }
    .ns-chat__estado-texto {
      flex: none;
    }
    .ns-chat__estado-conv {
      overflow: hidden;
      color: var(--ns-text-tertiary);
      text-overflow: ellipsis;
    }
    .ns-chat__punto {
      flex: none;
      width: 7px;
      height: 7px;
      border-radius: var(--ns-radius-full);
      background: var(--ns-brand);
      box-shadow: 0 0 0 3px var(--ns-brand-bg);
    }
    .ns-chat__estado--escribiendo .ns-chat__punto {
      animation: ns-chat-latido 1.2s infinite ease-in-out;
    }
    .ns-chat__acciones {
      display: flex;
      flex: none;
      gap: var(--ns-space-2);
      align-items: center;
    }
    .ns-chat__icono-boton {
      display: inline-flex;
      flex: none;
      gap: var(--ns-space-2);
      align-items: center;
      justify-content: center;
      min-width: 40px;
      height: 40px;
      padding: 0 var(--ns-space-2);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-full);
      background: rgba(9, 34, 23, 0.6);
      color: var(--ns-text-secondary);
      font: 600 0.8125rem/1 var(--ns-font-body);
      cursor: pointer;
      transition:
        border-color var(--ns-duration-fast) var(--ns-ease-out),
        color var(--ns-duration-fast) var(--ns-ease-out),
        background-color var(--ns-duration-fast) var(--ns-ease-out);
      &:hover {
        border-color: var(--ns-brand-border);
        background: var(--ns-brand-bg);
        color: var(--ns-brand);
      }
      &:focus-visible {
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: 2px;
      }
      @include bp.down(md) {
        min-width: 44px;
        height: 44px;
      }
    }
    .ns-chat__icono-boton--marca {
      padding: 0 var(--ns-space-3);
      color: var(--ns-brand);
    }
    // En móvil, el botón de contexto queda solo con su icono.
    .ns-chat__boton-texto {
      @include bp.down(sm) {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
    }
    @include bp.down(sm) {
      .ns-chat__icono-boton--marca {
        padding: 0;
      }
      .ns-chat__estado-conv {
        display: none;
      }
    }

    /* ---------- Mensajes ---------- */
    .ns-chat__mensajes {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: var(--ns-brand-border) transparent;
      &:focus-visible {
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: -2px;
      }
    }
    // Hilo a ancho de lectura, centrado (como los asistentes de referencia).
    .ns-chat__hilo {
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
      width: 100%;
      max-width: 960px;
      min-height: 100%;
      margin: 0 auto;
      padding: var(--ns-space-6) var(--ns-space-6) var(--ns-space-4);
      @include bp.down(md) {
        padding: var(--ns-space-4) var(--ns-space-3) var(--ns-space-3);
      }
    }
    .ns-chat__lista {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-6);
      margin: 0;
      padding: 0;
      list-style: none;
      @include bp.down(md) {
        gap: var(--ns-space-4);
      }
    }
    .ns-chat__cargando {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-5);
    }
    .ns-chat__esqueleto-usuario {
      align-self: flex-end;
    }

    /* ---------- Estado inicial ---------- */
    .ns-chat__bienvenida {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: var(--ns-space-3);
      align-items: center;
      justify-content: center;
      padding: var(--ns-space-6) 0;
      text-align: center;
    }
    .ns-chat__logo {
      display: grid;
      place-items: center;
      width: 72px;
      height: 72px;
      margin-bottom: var(--ns-space-2);
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-full);
      background: radial-gradient(circle at 50% 30%, rgba(50, 213, 131, 0.22), rgba(50, 213, 131, 0.04) 70%);
      box-shadow: 0 0 0 8px rgba(50, 213, 131, 0.05);
    }
    .ns-chat__bienvenida-titulo {
      color: var(--ns-text);
      font: 800 clamp(1.375rem, 1.1rem + 1vw, 1.75rem) / 1.25 var(--ns-font-display);
      letter-spacing: -0.015em;
    }
    .ns-chat__bienvenida-texto {
      max-width: 440px;
      color: var(--ns-text-secondary);
      font: 400 0.9375rem/1.5rem var(--ns-font-body);
    }
    .ns-chat__capacidades {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--ns-space-3);
      width: 100%;
      max-width: 640px;
      margin: var(--ns-space-4) 0 0;
      padding: 0;
      list-style: none;
      @include bp.down(sm) {
        grid-template-columns: minmax(0, 1fr);
        gap: var(--ns-space-2);
      }
    }
    .ns-chat__capacidad {
      display: flex;
      flex-direction: column;
      gap: 4px;
      align-items: flex-start;
      padding: var(--ns-space-4);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      background: var(--ns-surface-tile);
      text-align: left;
      strong {
        margin-top: var(--ns-space-2);
        color: var(--ns-text);
        font: 700 0.875rem/1.25rem var(--ns-font-body);
      }
      > span:last-child {
        color: var(--ns-text-tertiary);
        font: 400 0.8125rem/1.125rem var(--ns-font-body);
      }
      // En móvil, icono a la izquierda y texto en dos líneas: más compacto.
      @include bp.down(sm) {
        display: grid;
        grid-template-columns: 36px minmax(0, 1fr);
        column-gap: var(--ns-space-3);
        padding: var(--ns-space-3);
        .ns-chat__capacidad-icono {
          grid-row: span 2;
        }
        strong {
          margin-top: 0;
        }
      }
    }
    .ns-chat__capacidad-icono {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: var(--ns-radius-md);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }

    /* ---------- Error de carga ---------- */
    .ns-chat__estado-error {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: var(--ns-space-4);
      align-items: center;
      justify-content: center;
      ns-alert {
        width: 100%;
        max-width: 520px;
      }
    }
    .ns-chat__estado-icono {
      display: grid;
      place-items: center;
      width: 56px;
      height: 56px;
      border: 1px solid var(--ns-error-border);
      border-radius: var(--ns-radius-full);
      background: var(--ns-error-bg);
      color: var(--ns-error);
    }

    /* ---------- Escribiendo ---------- */
    .ns-chat__escribiendo {
      display: flex;
      gap: var(--ns-space-3);
      align-items: center;
      margin-top: var(--ns-space-6);
    }
    .ns-chat__escribiendo-avatar {
      display: grid;
      flex: none;
      place-items: center;
      width: 32px;
      height: 32px;
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-full);
      background: var(--ns-brand-bg);
    }
    .ns-chat__escribiendo-burbuja {
      display: inline-flex;
      gap: var(--ns-space-3);
      align-items: center;
      padding: var(--ns-space-3) var(--ns-space-4);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      background: var(--ns-surface-tile);
      color: var(--ns-text-secondary);
      font: 500 0.8125rem/1.25rem var(--ns-font-body);
    }
    .ns-chat__puntos {
      display: inline-flex;
      gap: 4px;
      color: var(--ns-brand);
      span {
        width: 7px;
        height: 7px;
        border-radius: var(--ns-radius-full);
        background: currentColor;
        animation: ns-chat-punto 1.2s infinite ease-in-out;
      }
      span:nth-child(2) {
        animation-delay: 0.15s;
      }
      span:nth-child(3) {
        animation-delay: 0.3s;
      }
    }
    @keyframes ns-chat-punto {
      0%,
      80%,
      100% {
        opacity: 0.3;
        transform: translateY(0);
      }
      40% {
        opacity: 1;
        transform: translateY(-2px);
      }
    }
    @keyframes ns-chat-latido {
      50% {
        opacity: 0.35;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .ns-chat__puntos span,
      .ns-chat__estado--escribiendo .ns-chat__punto {
        animation: none;
      }
    }

    /* ---------- Pie fijo ---------- */
    .ns-chat__pie {
      flex: none;
      padding: 10px var(--ns-space-6) max(var(--ns-space-3), env(safe-area-inset-bottom));
      border-top: 1px solid var(--ns-border-tinted);
      background: linear-gradient(180deg, rgba(5, 13, 10, 0.6), rgba(5, 13, 10, 0.92));
      backdrop-filter: var(--ns-blur);
      @include bp.down(md) {
        padding: var(--ns-space-2) var(--ns-space-3) max(var(--ns-space-2), env(safe-area-inset-bottom));
      }
    }
    .ns-chat__pie-interior {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-3);
      max-width: 912px;
      margin: 0 auto;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatComponent {
  protected readonly store = inject(AsistenteStore);
  private readonly asistente = inject(AsistenteService);
  private readonly auth = inject(AuthService);
  private readonly toasts = inject(NsToastService);

  /** Texto del compositor (p. ej. el borrador de "Preguntar al asistente"). */
  readonly borrador = model('');
  /** Conversación nueva (/asistente, sin :id): solo entonces se piden las sugerencias. */
  readonly nueva = input(false);
  /** Muestra los botones de historial y nueva conversación (cuando la lista va en un drawer). */
  readonly botonLista = input(false);
  /** Muestra el botón del panel de contexto (por debajo de xl). */
  readonly botonContexto = input(false);
  readonly abrirLista = output<void>();
  readonly abrirContexto = output<void>();
  readonly nuevaConversacion = output<void>();

  protected readonly max = MAX_CARACTERES_MENSAJE;
  protected readonly limite = LIMITE_MENSAJES_DIA;
  /** Cuenta de administración: asistente del panel. */
  protected readonly esAdmin = this.auth.esAdmin;
  protected readonly capacidades = computed(() => (this.esAdmin() ? CAPACIDADES_ADMIN : CAPACIDADES));
  protected readonly esperaLimite = new EsperaLimite();
  protected readonly esperaCorreo = new EsperaLimite();
  protected readonly reenviando = signal(false);
  /** Texto de la región aria-live: la respuesta completa del asistente al llegar. */
  protected readonly anuncio = signal('');

  private readonly contenedor = viewChild<ElementRef<HTMLElement>>('mensajes');

  protected readonly titulo = computed(() => tituloConversacion(this.store.titulo()));
  /** Nombre de pila para el saludo del estado inicial. */
  protected readonly nombre = computed(() => this.auth.cuenta()?.nombre?.trim().split(/\s+/)[0] ?? '');
  protected readonly bloqueadoPorEmail = computed(
    () => this.store.bloqueo()?.tipo === 'email' || this.auth.cuenta()?.emailVerificado === false,
  );

  /** Sugerencias solo en una conversación nueva y vacía (se piden una vez). */
  private readonly peticionSugerencias = rxResource({
    params: () => (this.nueva() && this.store.vacia() ? true : undefined),
    stream: () => this.asistente.sugerencias(),
  });
  protected readonly sugerencias = computed(() =>
    this.store.vacia() && this.peticionSugerencias.hasValue() ? this.peticionSugerencias.value() : [],
  );

  constructor() {
    // Al terminar un envío: anuncia la respuesta (o el error) y lleva el bloqueo a la espera del 429.
    let estabaEnviando = false;
    effect(() => {
      const enviando = this.store.enviando();
      untracked(() => {
        if (estabaEnviando && !enviando) {
          const ultimo = this.store.mensajes().at(-1);
          if (ultimo?.rol === 'ASISTENTE') {
            this.anuncio.set(`El asistente responde: ${ultimo.contenido}`);
            this.esperaLimite.limpiar();
          } else if (ultimo?.estado === 'error') {
            this.anuncio.set(`No se ha podido enviar el mensaje. ${ultimo.error ?? ''}`.trim());
          }
          const bloqueo = this.store.bloqueo();
          if (bloqueo?.tipo === 'limite') this.esperaLimite.iniciar(bloqueo.retryAfterSegundos);
        }
        estabaEnviando = enviando;
      });
    });

    // Scroll al último mensaje cuando llegan mensajes o aparece "Escribiendo…".
    afterRenderEffect(() => {
      this.store.mensajes().length;
      this.store.enviando();
      const el = this.contenedor()?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  protected enviar(texto: string): void {
    void this.store.enviar(texto);
  }

  protected datos(m: MensajeVista): string[] {
    return m.rol === 'ASISTENTE' ? datosConsultados(m.herramientasUsadas) : [];
  }

  protected hora(m: MensajeVista): string | null {
    return m.estado === 'enviado' ? formatearFecha(m.creadoEn, 'hora') : null;
  }

  protected async valorar(m: MensajeVista, valor: 1 | -1): Promise<void> {
    try {
      await this.store.valorar(m.id, valor);
    } catch (e) {
      this.toasts.error('No hemos podido guardar tu valoración', aApiError(e).detalle);
    }
  }

  protected async reenviarCorreo(): Promise<void> {
    const email = this.auth.cuenta()?.email;
    if (!email || this.reenviando() || this.esperaCorreo.activa()) return;
    this.reenviando.set(true);
    this.esperaCorreo.limpiar();
    try {
      await firstValueFrom(this.auth.reenviarVerificacion(email));
      this.toasts.exito('Correo reenviado', `Revisa la bandeja de ${email}. El enlace caduca en 24 horas.`);
    } catch (e) {
      const error = aApiError(e);
      if (error.status === 429) this.esperaCorreo.iniciar(error.retryAfterSegundos);
      else this.toasts.error('No hemos podido reenviar el correo', error.detalle);
    } finally {
      this.reenviando.set(false);
    }
  }
}
