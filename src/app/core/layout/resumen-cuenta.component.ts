import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

/**
 * Cabecera del menú del usuario (topbar, ordenador): foto de perfil grande con aro verde (o las
 * iniciales), nombre, email y si está verificado. Va dentro del CDK Menu; no es interactiva.
 */
@Component({
  selector: 'app-resumen-cuenta',
  imports: [LucideDynamicIcon],
  template: `
    <span class="ns-rc__avatar" aria-hidden="true">
      @if (foto(); as f) {
        <img class="ns-avatar-foto" [src]="f" alt="" />
      } @else {
        {{ iniciales() }}
      }
    </span>
    <span class="ns-rc__textos">
      <span class="ns-rc__nombre">{{ nombre() }}</span>
      <span class="ns-rc__email">{{ email() }}</span>
      @if (verificado()) {
        <span class="ns-rc__estado">
          <svg lucideIcon="circle-check" [size]="12" aria-hidden="true"></svg>Email verificado
        </span>
      } @else {
        <span class="ns-rc__estado ns-rc__estado--aviso">
          <svg lucideIcon="triangle-exclamation-point" [size]="12" aria-hidden="true"></svg>Email sin verificar
        </span>
      }
    </span>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: var(--ns-space-3);
      margin-bottom: var(--ns-space-2);
      padding: var(--ns-space-3);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      background: rgba(9, 34, 23, 0.6);
    }
    .ns-rc__avatar {
      display: grid;
      flex-shrink: 0;
      place-items: center;
      width: 56px;
      height: 56px;
      overflow: hidden;
      border: 2px solid var(--ns-brand);
      border-radius: var(--ns-radius-full);
      background: radial-gradient(circle at 30% 25%, var(--ns-leaf), var(--ns-action-primary) 70%);
      box-shadow: 0 0 0 4px var(--ns-brand-bg);
      color: var(--ns-text-inverse);
      font: 800 1.125rem/1 var(--ns-font-display);
    }
    .ns-rc__textos {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      min-width: 0;
    }
    .ns-rc__nombre,
    .ns-rc__email {
      max-width: 100%;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .ns-rc__nombre {
      color: var(--ns-text);
      font: 700 0.9375rem/1.25rem var(--ns-font-body);
    }
    .ns-rc__email {
      color: var(--ns-text-secondary);
      font-size: 0.8125rem;
    }
    .ns-rc__estado {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin-top: 4px;
      padding: 1px 8px;
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-full);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
      font: 600 0.6875rem/1rem var(--ns-font-body);
    }
    .ns-rc__estado--aviso {
      border-color: var(--ns-warning-border);
      background: var(--ns-warning-bg);
      color: var(--ns-warning);
    }
  `,
  host: { class: 'ns-menu__perfil' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResumenCuentaComponent {
  readonly nombre = input.required<string>();
  readonly email = input.required<string>();
  readonly verificado = input(true);
  readonly foto = input<string | null>(null);
  readonly iniciales = input('');
}
