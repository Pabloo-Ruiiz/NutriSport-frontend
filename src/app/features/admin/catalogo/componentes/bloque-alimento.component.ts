import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import { idUnico } from '@shared/ui/form/control-campo';

/**
 * Bloque de contenido de la ficha y de la revisión de alérgenos, con la misma cabecera que los
 * bloques del formulario de alimento (casilla con icono + título + ayuda), para que ver, revisar y
 * editar se lean igual. Lo que lleve `bloqueExtra` va a la derecha del título (p. ej. un contador).
 *
 *   <app-bloque-alimento icono="flame" titulo="Valores por 100 g" ayuda="…">…</app-bloque-alimento>
 */
@Component({
  selector: 'app-bloque-alimento',
  imports: [LucideDynamicIcon],
  template: `
    <section class="ns-ba" [attr.aria-labelledby]="idTitulo">
      <header class="ns-ba__cabecera">
        <span class="ns-ba__icono" aria-hidden="true"><svg [lucideIcon]="icono()" [size]="18"></svg></span>
        <span class="ns-ba__textos">
          <h3 class="ns-ba__titulo" [id]="idTitulo">{{ titulo() }}</h3>
          @if (ayuda(); as ayuda) {
            <p class="ns-ba__ayuda">{{ ayuda }}</p>
          }
        </span>
        <ng-content select="[bloqueExtra]" />
      </header>
      <ng-content />
    </section>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .ns-ba {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-4);
      height: 100%;
      padding: var(--ns-space-5);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      background: var(--ns-surface-tinted);
      box-sizing: border-box;
    }
    .ns-ba__cabecera {
      display: flex;
      align-items: center;
      gap: var(--ns-space-3);
    }
    .ns-ba__icono {
      display: grid;
      flex-shrink: 0;
      place-items: center;
      width: 36px;
      height: 36px;
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-lg);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
    .ns-ba__textos {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }
    .ns-ba__titulo {
      margin: 0;
      font: 700 1rem/1.375rem var(--ns-font-display);
      letter-spacing: -0.01em;
    }
    .ns-ba__ayuda {
      margin: 0;
      color: var(--ns-text-secondary);
      font-size: 0.8125rem;
      line-height: 1.25rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BloqueAlimentoComponent {
  readonly icono = input.required<string>();
  readonly titulo = input.required<string>();
  readonly ayuda = input<string>();

  protected readonly idTitulo = idUnico('ns-bloque-alimento');
}
