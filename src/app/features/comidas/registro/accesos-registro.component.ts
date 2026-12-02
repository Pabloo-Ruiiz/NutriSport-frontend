import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';

/**
 * Accesos rápidos del registro de comidas: "Código de barras", "Foto del plato" (con la marca IA:
 * la reconoce la inteligencia artificial) y "Copiar comida anterior", en tres tarjetas iguales con
 * icono. Los enlaces llevan la fecha y el tipo de la comida (`params`); "Copiar" emite `copiar`.
 */
@Component({
  selector: 'app-accesos-registro',
  imports: [LucideDynamicIcon, RouterLink],
  template: `
    <ul class="ns-acc" role="list" aria-label="Otras formas de añadir">
      <li>
        <a class="ns-acc__item" routerLink="/escaner" [queryParams]="params()">
          <span class="ns-acc__icono" aria-hidden="true"><svg lucideIcon="scan-barcode" [size]="20"></svg></span>
          <span class="ns-acc__textos">
            <span class="ns-acc__titulo">Código de barras</span>
            <span class="ns-acc__detalle">Escanea el envase</span>
          </span>
        </a>
      </li>
      <li>
        <a class="ns-acc__item" routerLink="/comidas/foto" [queryParams]="params()">
          <span class="ns-acc__icono" aria-hidden="true"><svg lucideIcon="camera" [size]="20"></svg></span>
          <span class="ns-acc__textos">
            <span class="ns-acc__titulo">Foto del plato <span class="ns-acc__ia">IA</span></span>
            <span class="ns-acc__detalle">Reconoce los alimentos</span>
          </span>
        </a>
      </li>
      <li>
        <button type="button" class="ns-acc__item" (click)="copiar.emit()">
          <span class="ns-acc__icono" aria-hidden="true"><svg lucideIcon="copy" [size]="20"></svg></span>
          <span class="ns-acc__textos">
            <span class="ns-acc__titulo">Copiar comida anterior</span>
            <span class="ns-acc__detalle">Repite una de otro día</span>
          </span>
        </button>
      </li>
    </ul>
  `,
  styles: `
    @use 'abstracts/breakpoints' as bp;
    @use 'abstracts/mixins' as m;

    :host {
      display: block;
    }
    .ns-acc {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--ns-space-2);
      margin: 0;
      padding: 0;
      list-style: none;
      @include bp.up(md) {
        gap: var(--ns-space-3);
      }
    }
    // Móvil: icono arriba y título corto; desde md: icono a la izquierda, título y detalle.
    .ns-acc__item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--ns-space-2);
      width: 100%;
      height: 100%;
      min-height: 76px;
      padding: var(--ns-space-3) var(--ns-space-2);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      background: rgba(5, 13, 10, 0.55);
      color: var(--ns-text);
      font: inherit;
      text-align: center;
      text-decoration: none;
      cursor: pointer;
      transition:
        border-color var(--ns-duration-fast) var(--ns-ease-out),
        background-color var(--ns-duration-fast) var(--ns-ease-out);
      &:hover {
        border-color: var(--ns-brand);
        background: var(--ns-brand-bg);
      }
      &:focus-visible {
        @include m.focus-ring;
      }
      @include bp.up(md) {
        flex-direction: row;
        min-height: 64px;
        padding: var(--ns-space-3);
        text-align: start;
      }
    }
    .ns-acc__icono {
      display: grid;
      flex-shrink: 0;
      place-items: center;
      width: 40px;
      height: 40px;
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-lg);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
    .ns-acc__textos {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .ns-acc__titulo {
      font: 700 0.75rem/1rem var(--ns-font-display);
      @include bp.up(md) {
        font-size: 0.8125rem;
        line-height: 1.125rem;
      }
    }
    // La foto la analiza la IA: marca discreta (el violeta queda para lo que hace la IA).
    .ns-acc__ia {
      margin-left: 2px;
      padding: 0 5px;
      border: 1px solid var(--ns-ai-border);
      border-radius: var(--ns-radius-full);
      color: var(--ns-text-secondary);
      font-size: 0.625rem;
      vertical-align: 1px;
    }
    .ns-acc__detalle {
      display: none;
      color: var(--ns-text-tertiary);
      font-size: 0.75rem;
      line-height: 1rem;
      @include bp.up(lg) {
        display: block;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccesosRegistroComponent {
  /** Fecha y tipo de la comida para la foto y el escáner. */
  readonly params = input.required<Record<string, string>>();
  readonly copiar = output<void>();
}
