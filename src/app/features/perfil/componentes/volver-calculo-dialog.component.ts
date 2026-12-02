import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { ObjetivosResponse } from '@core/models';
import { formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsPanelMarcaComponent } from '@shared/ui/overlay/panel-marca.component';

/**
 * «¿Volver al cálculo automático?» (DESIGN.md «Mi perfil»): panel de marca con los objetivos que
 * fijaste a mano y lo que cambia al volver al cálculo. Se cierra con true (confirmar) o con
 * false/undefined (cancelar); la petición la hace quien lo abre.
 */
@Component({
  selector: 'app-volver-calculo-dialog',
  imports: [LucideDynamicIcon, NsButtonComponent, NsPanelMarcaComponent],
  template: `
    <ns-panel-marca
      icono="refresh-cw"
      overline="Objetivos diarios"
      subtitulo="Tus objetivos volverán a ajustarse a tu perfil."
    >
      <div class="ns-volver">
        @if (actuales; as o) {
          <section class="ns-volver__bloque" aria-labelledby="ns-volver-actuales">
            <h3 class="ns-volver__etiqueta" id="ns-volver-actuales">
              <svg lucideIcon="pencil" [size]="14" aria-hidden="true"></svg>Ahora · fijados por ti
            </h3>
            <dl class="ns-volver__cifras">
              <div class="ns-volver__cifra ns-volver__cifra--kcal">
                <dt>Energía</dt>
                <dd class="ns-tnum">{{ n(o.kcal) }}<small>kcal</small></dd>
              </div>
              <div class="ns-volver__cifra ns-volver__cifra--proteina">
                <dt>Proteína</dt>
                <dd class="ns-tnum">{{ n(o.proteinaG) }}<small>g</small></dd>
              </div>
              <div class="ns-volver__cifra ns-volver__cifra--hidratos">
                <dt>Hidratos</dt>
                <dd class="ns-tnum">{{ n(o.carbohidratosG) }}<small>g</small></dd>
              </div>
              <div class="ns-volver__cifra ns-volver__cifra--grasa">
                <dt>Grasa</dt>
                <dd class="ns-tnum">{{ n(o.grasaG) }}<small>g</small></dd>
              </div>
            </dl>
          </section>
        }

        <section class="ns-volver__bloque" aria-labelledby="ns-volver-despues">
          <h3 class="ns-volver__etiqueta" id="ns-volver-despues">
            <svg lucideIcon="refresh-cw" [size]="14" aria-hidden="true"></svg>Al volver al cálculo
          </h3>
          <ul class="ns-volver__lista" role="list">
            <li>
              <span class="ns-volver__punto" aria-hidden="true"><svg lucideIcon="user" [size]="16"></svg></span>
              Calcularemos tu energía y tus macros con tu perfil actual: peso, actividad y objetivo.
            </li>
            <li>
              <span class="ns-volver__punto" aria-hidden="true"><svg lucideIcon="scale" [size]="16"></svg></span>
              Se recalcularán solos cada vez que cambies tu perfil o registres tu peso.
            </li>
            <li class="ns-volver__aviso">
              <span class="ns-volver__punto" aria-hidden="true">
                <svg lucideIcon="triangle-exclamation-point" [size]="16"></svg>
              </span>
              Perderás las cifras que fijaste a mano.
            </li>
          </ul>
        </section>
      </div>

      <button nsPanelPie nsButton type="button" variant="secondary" (click)="ref.close(false)">Cancelar</button>
      <button nsPanelPie nsButton type="button" icon="refresh-cw" (click)="ref.close(true)">Volver al cálculo</button>
    </ns-panel-marca>
  `,
  styles: `
    .ns-volver {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-4);
    }
    .ns-volver__bloque {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-3);
      padding: var(--ns-space-4);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      background: rgba(9, 34, 23, 0.55);
    }
    .ns-volver__etiqueta {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      color: var(--ns-text-tertiary);
      font: 700 0.6875rem/1rem var(--ns-font-body);
      letter-spacing: 0.08em;
      text-transform: uppercase;
      svg {
        color: var(--ns-brand);
      }
    }
    .ns-volver__cifras {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: var(--ns-space-2);
      margin: 0;
      @media (max-width: 479.98px) {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    .ns-volver__cifra {
      --ns-volver-color: var(--ns-data-kcal);
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      padding: var(--ns-space-2) var(--ns-space-3);
      border: 1px solid var(--ns-border-tinted);
      border-top: 2px solid var(--ns-volver-color);
      border-radius: var(--ns-radius-md);
      dt {
        color: var(--ns-volver-color);
        font: 700 0.75rem/1rem var(--ns-font-body);
      }
      dd {
        margin: 0;
        color: var(--ns-text);
        font: 800 1.125rem/1.5rem var(--ns-font-display);
        white-space: nowrap;
        small {
          margin-left: 2px;
          color: var(--ns-text-tertiary);
          font: 500 0.75rem/1rem var(--ns-font-body);
        }
      }
    }
    .ns-volver__cifra--proteina {
      --ns-volver-color: var(--ns-data-protein);
    }
    .ns-volver__cifra--hidratos {
      --ns-volver-color: var(--ns-data-carbs);
    }
    .ns-volver__cifra--grasa {
      --ns-volver-color: var(--ns-data-fat);
    }
    .ns-volver__lista {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-3);
      margin: 0;
      padding: 0;
      list-style: none;
      li {
        display: flex;
        align-items: flex-start;
        gap: var(--ns-space-3);
        color: var(--ns-text-secondary);
        font: 400 0.875rem/1.25rem var(--ns-font-body);
      }
    }
    .ns-volver__punto {
      display: grid;
      flex-shrink: 0;
      place-items: center;
      width: 28px;
      height: 28px;
      border-radius: var(--ns-radius-md);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
    .ns-volver__aviso {
      color: var(--ns-text) !important;
      font-weight: 600 !important;
      .ns-volver__punto {
        background: var(--ns-warning-bg);
        color: var(--ns-warning);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VolverCalculoDialogComponent {
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
  protected readonly actuales = inject<ObjetivosResponse | null>(DIALOG_DATA, { optional: true });
  protected readonly n = formatearNumero;
}
