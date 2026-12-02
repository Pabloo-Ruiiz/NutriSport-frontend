import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';

import { AuthService } from '@core/services/auth.service';
import { NsBadgeComponent } from '@shared/ui/feedback/badge.component';
import { NsDisclaimerComponent } from '@shared/ui/feedback/disclaimer.component';
import { ReenviarVerificacionComponent } from '../auth/componentes/reenviar-verificacion.component';

/** Límites diarios de la IA (NutriSport_API.md §2.3). */
export const LIMITES_IA = [
  {
    icono: 'camera',
    nombre: 'Análisis de fotos',
    limite: 20,
    unidad: 'análisis al día',
    texto: 'Estima los alimentos y las cantidades de un plato a partir de una foto.',
    ruta: '/comidas/foto',
    accion: 'Analizar una foto',
  },
  {
    icono: 'bot',
    nombre: 'Mensajes al asistente',
    limite: 50,
    unidad: 'mensajes al día',
    texto: 'Pregunta sobre tus comidas, tu plan o tu progreso: consulta tus datos para responder.',
    ruta: '/asistente',
    accion: 'Abrir el asistente',
  },
] as const;

/** Cómo leer lo que responde la IA. */
const LIMITACIONES = [
  { icono: 'info', texto: 'Sus estimaciones y respuestas son orientativas y pueden equivocarse.' },
  { icono: 'eye', texto: 'Revisa siempre los alimentos y las cantidades antes de guardar un análisis.' },
  { icono: 'lock', texto: 'Solo consulta tus datos para responder: los cambios en tu plan los haces tú.' },
  { icono: 'shield-check', texto: 'No sustituye el consejo de un profesional sanitario o dietista-nutricionista.' },
] as const;

/**
 * Configuración › Uso de IA (DESIGN.md «Configuración»): los dos límites diarios en tarjetas iguales,
 * el email verificado (requisito de la IA, §4) y cómo leer sus respuestas.
 *
 * La API no tiene endpoint de uso diario (NutriSport_API.md §11.7): no se puede mostrar lo gastado
 * hoy, así que la barra de consumo lo dice en lugar de inventarlo; al llegar al límite, cada función
 * avisa con el 429 y su tiempo de espera.
 */
@Component({
  selector: 'app-uso-ia',
  imports: [LucideDynamicIcon, NsBadgeComponent, NsDisclaimerComponent, ReenviarVerificacionComponent, RouterLink],
  template: `
    <header class="ns-seccion__cabecera">
      <span class="ns-bloque__icono" aria-hidden="true"><svg lucideIcon="sparkles" [size]="20"></svg></span>
      <div class="ns-bloque__titulos">
        <h2 class="ns-seccion__titulo">Uso de IA</h2>
        <p class="ns-seccion__texto">Cuánto puedes usar cada función al día y qué necesitas para usarlas.</p>
      </div>
    </header>

    <!-- Límites diarios -->
    <section class="ns-limites" aria-labelledby="ns-limites-titulo">
      <h3 class="ns-sr-only" id="ns-limites-titulo">Límites diarios</h3>
      @for (l of limites; track l.nombre) {
        <article class="ns-bloque ns-limite">
          <div class="ns-bloque__cabecera">
            <span class="ns-bloque__icono" aria-hidden="true"><svg [lucideIcon]="l.icono" [size]="20"></svg></span>
            <div class="ns-bloque__titulos">
              <h4 class="ns-bloque__titulo">{{ l.nombre }}</h4>
              <p class="ns-bloque__texto">{{ l.texto }}</p>
            </div>
          </div>
          <div class="ns-bloque__cuerpo">
            <p class="ns-limite__valor ns-tnum">
              <strong>{{ l.limite }}</strong> {{ l.unidad }}
            </p>
            <div class="ns-limite__uso">
              <span class="ns-limite__barra" aria-hidden="true"></span>
              <span class="ns-bloque__nota">Uso de hoy: aún no disponible</span>
            </div>
          </div>
          <footer class="ns-bloque__pie">
            <a class="ns-limite__enlace" [routerLink]="l.ruta">
              {{ l.accion }}<svg lucideIcon="chevron-right" [size]="16" aria-hidden="true"></svg>
            </a>
          </footer>
        </article>
      }
    </section>
    <p class="ns-bloque__nota ns-uso__nota">
      <svg lucideIcon="clock" [size]="12" aria-hidden="true"></svg>
      Todavía no podemos mostrarte cuántos llevas hoy. Si llegas al límite, te diremos cuánto falta para poder seguir.
    </p>

    <!-- Email verificado -->
    <section
      class="ns-bloque ns-verificacion"
      [class.ns-verificacion--pendiente]="!verificado()"
      aria-labelledby="ns-requisitos-titulo"
    >
      <div class="ns-bloque__cabecera">
        <span class="ns-bloque__icono" aria-hidden="true">
          <svg [lucideIcon]="verificado() ? 'mail-check' : 'triangle-exclamation-point'" [size]="20"></svg>
        </span>
        <div class="ns-bloque__titulos">
          <h3 class="ns-bloque__titulo" id="ns-requisitos-titulo">Email verificado</h3>
          <p class="ns-bloque__texto">
            @if (verificado()) {
              Puedes usar el análisis de fotos y el asistente.
            } @else {
              Para usar el análisis de fotos y el asistente tienes que verificar tu email. Abre el enlace que te
              enviamos o pide uno nuevo.
            }
          </p>
        </div>
        @if (verificado()) {
          <ns-badge variant="success" icon="circle-check">Verificado</ns-badge>
        } @else {
          <ns-badge variant="warning" icon="triangle-exclamation-point">Sin verificar</ns-badge>
        }
      </div>
      @if (!verificado()) {
        <div class="ns-bloque__cuerpo">
          <app-reenviar-verificacion [email]="email()" textoBoton="Reenviar correo de verificación" />
        </div>
      }
    </section>

    <!-- Limitaciones -->
    <section class="ns-bloque" aria-labelledby="ns-limitaciones-titulo">
      <div class="ns-bloque__cabecera">
        <span class="ns-bloque__icono" aria-hidden="true"><svg lucideIcon="info" [size]="20"></svg></span>
        <div class="ns-bloque__titulos">
          <h3 class="ns-bloque__titulo" id="ns-limitaciones-titulo">Cómo leer lo que dice la IA</h3>
          <p class="ns-bloque__texto">Te ayuda a decidir, pero la última palabra es tuya.</p>
        </div>
      </div>
      <div class="ns-bloque__cuerpo">
        <ul class="ns-limitaciones" role="list">
          @for (l of limitaciones; track l.texto) {
            <li><svg [lucideIcon]="l.icono" [size]="16" aria-hidden="true"></svg>{{ l.texto }}</li>
          }
        </ul>
        <ns-disclaimer context="ia" />
      </div>
    </section>
  `,
  styleUrls: ['./secciones.scss'],
  styles: `
    .ns-limites {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--ns-space-4);
      @media (max-width: 767.98px) {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .ns-limite .ns-bloque__cuerpo {
      flex: 1;
    }
    .ns-limite__valor {
      color: var(--ns-text-secondary);
      font: 600 0.875rem/1.25rem var(--ns-font-body);
      strong {
        margin-right: 4px;
        color: var(--ns-brand);
        font: 800 2.25rem/1 var(--ns-font-display);
      }
    }
    .ns-limite__uso {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    // Sin dato de consumo: barra vacía y discontinua (no se inventa el uso).
    .ns-limite__barra {
      display: block;
      height: 8px;
      border: 1px dashed var(--ns-brand-border);
      border-radius: var(--ns-radius-full);
      background: rgba(9, 34, 23, 0.6);
    }
    .ns-limite__enlace {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-height: 32px;
      color: var(--ns-brand);
      font: 700 0.875rem/1 var(--ns-font-body);
      text-decoration: none;
      &:hover {
        text-decoration: underline;
      }
    }
    .ns-uso__nota {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: calc(-1 * var(--ns-space-2));
      padding: 0 var(--ns-space-1);
      svg {
        flex-shrink: 0;
        color: var(--ns-brand);
      }
    }
    .ns-verificacion {
      border-color: var(--ns-brand-border);
    }
    .ns-verificacion--pendiente {
      border-color: var(--ns-warning-border);
      .ns-bloque__icono {
        border-color: var(--ns-warning-border);
        background: var(--ns-warning-bg);
        color: var(--ns-warning);
      }
    }
    .ns-limitaciones {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--ns-space-2);
      margin: 0;
      padding: 0;
      list-style: none;
      li {
        display: flex;
        align-items: flex-start;
        gap: var(--ns-space-2);
        padding: var(--ns-space-3);
        border: 1px solid var(--ns-border-tinted);
        border-radius: var(--ns-radius-lg);
        background: rgba(9, 34, 23, 0.5);
        color: var(--ns-text-secondary);
        font-size: 0.8125rem;
        line-height: 1.25rem;
      }
      svg {
        flex-shrink: 0;
        margin-top: 2px;
        color: var(--ns-brand);
      }
      @media (max-width: 479.98px) {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsoIaComponent {
  private readonly auth = inject(AuthService);

  protected readonly limites = LIMITES_IA;
  protected readonly limitaciones = LIMITACIONES;
  protected readonly verificado = this.auth.emailVerificado;
  protected readonly email = computed(() => this.auth.cuenta()?.email ?? null);
}
