import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import { idUnico } from '@shared/ui/form/control-campo';

/** Tono del estado: marca (vacío inicial), neutro (sin resultados) o error. */
export type TonoEstado = 'marca' | 'neutro' | 'error';

export interface Beneficio {
  icono: string;
  titulo: string;
  texto: string;
}

/**
 * Estado de página del historial de comidas (vacío inicial, sin resultados y error): la misma
 * composición para todos (icono en un círculo, título, texto, beneficios opcionales y acciones
 * proyectadas con el atributo `estadoAcciones`), para que compartan identidad visual.
 *
 *   <app-estado-historial icono="calendar" tono="neutro" titulo="…" texto="…">
 *     <button estadoAcciones nsButton>…</button>
 *   </app-estado-historial>
 *
 * El de error es role="alert": se anuncia al aparecer.
 */
@Component({
  selector: 'app-estado-historial',
  imports: [LucideDynamicIcon],
  template: `
    <section
      class="ns-estado"
      [class]="'ns-estado ns-estado--' + tono()"
      [attr.role]="tono() === 'error' ? 'alert' : null"
      [attr.aria-labelledby]="idTitulo"
    >
      <span class="ns-estado__icono" aria-hidden="true"><svg [lucideIcon]="icono()" [size]="28"></svg></span>
      <h3 class="ns-estado__titulo" [id]="idTitulo">{{ titulo() }}</h3>
      @if (texto()) {
        <p class="ns-estado__texto">{{ texto() }}</p>
      }
      @if (beneficios().length) {
        <ul class="ns-estado__beneficios" role="list">
          @for (b of beneficios(); track b.titulo) {
            <li>
              <span class="ns-estado__beneficio-icono" aria-hidden="true"
                ><svg [lucideIcon]="b.icono" [size]="18"></svg
              ></span>
              <span
                ><strong>{{ b.titulo }}</strong> {{ b.texto }}</span
              >
            </li>
          }
        </ul>
      }
      <div class="ns-estado__acciones"><ng-content select="[estadoAcciones]" /></div>
    </section>
  `,
  styles: `
    @use 'abstracts/breakpoints' as bp;
    @use 'abstracts/mixins' as m;

    :host {
      display: block;
    }
    .ns-estado {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--ns-space-3);
      padding: var(--ns-space-8) var(--ns-space-4);
      border: 1px solid var(--ns-border);
      border-radius: var(--ns-radius-xl);
      background: var(--ns-surface-tinted);
      text-align: center;
      animation: ns-estado-aparece var(--ns-duration-slow) var(--ns-ease-out) both;
      @include bp.up(md) {
        padding: var(--ns-space-12) var(--ns-space-8);
      }
      @include m.reduced-motion {
        animation: none;
      }
    }
    .ns-estado--error {
      border-color: var(--ns-error-border);
    }
    .ns-estado__icono {
      display: grid;
      place-items: center;
      width: 72px;
      height: 72px;
      margin-bottom: var(--ns-space-2);
      border: 1px solid var(--ns-brand-border);
      border-radius: 50%;
      background: radial-gradient(closest-side, rgba(50, 213, 131, 0.22), rgba(50, 213, 131, 0.06));
      color: var(--ns-brand);
    }
    .ns-estado--neutro .ns-estado__icono {
      border-color: var(--ns-border-strong);
      background: var(--ns-surface-muted);
      color: var(--ns-text-secondary);
    }
    .ns-estado--error .ns-estado__icono {
      border-color: var(--ns-error-border);
      background: var(--ns-error-bg);
      color: var(--ns-error);
    }
    .ns-estado__titulo {
      margin: 0;
      font: 800 1.25rem/1.75rem var(--ns-font-display);
      letter-spacing: -0.01em;
      @include bp.up(md) {
        font-size: 1.5rem;
        line-height: 2rem;
      }
    }
    .ns-estado__texto {
      max-width: 520px;
      margin: 0;
      color: var(--ns-text-secondary);
      font-size: 0.875rem;
      line-height: 1.375rem;
    }
    .ns-estado__acciones {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: var(--ns-space-2);
      margin-top: var(--ns-space-3);
      &:empty {
        display: none;
      }
    }
    .ns-estado__beneficios {
      display: grid;
      gap: var(--ns-space-2);
      width: 100%;
      max-width: 760px;
      margin: var(--ns-space-3) 0 0;
      padding: 0;
      list-style: none;
      text-align: start;
      @include bp.up(md) {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: var(--ns-space-3);
      }
      li {
        display: flex;
        align-items: flex-start;
        gap: var(--ns-space-3);
        padding: var(--ns-space-3);
        border: 1px solid var(--ns-border);
        border-radius: var(--ns-radius-lg);
        background: var(--ns-surface-tile);
        color: var(--ns-text-secondary);
        font-size: 0.8125rem;
        line-height: 1.25rem;
      }
      strong {
        color: var(--ns-text);
      }
    }
    .ns-estado__beneficio-icono {
      display: grid;
      flex-shrink: 0;
      place-items: center;
      width: 32px;
      height: 32px;
      border-radius: var(--ns-radius-lg);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
    @keyframes ns-estado-aparece {
      from {
        opacity: 0;
        transform: translateY(6px);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstadoHistorialComponent {
  readonly icono = input.required<string>();
  readonly tono = input<TonoEstado>('marca');
  readonly titulo = input.required<string>();
  readonly texto = input<string>();
  readonly beneficios = input<readonly Beneficio[]>([]);

  protected readonly idTitulo = idUnico('ns-estado-titulo');
}
