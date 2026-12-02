import { ChangeDetectionStrategy, Component, inject, input, numberAttribute } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon } from '@lucide/angular';

import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { idUnico } from '@shared/ui/form/control-campo';
import { NsInputDirective } from '@shared/ui/form/input.directive';
import { ComidaEditorStore } from './comida-editor.store';
import { LineaAlimentoComponent } from './linea-alimento.component';
import { TotalesComidaComponent } from './totales-comida.component';

/** Máximo de caracteres de las notas (RegistroComidaRequest.notas). */
export const MAX_NOTAS = 500;

/**
 * "Tu comida" (DESIGN.md §7.6): totales (kcal y macros), líneas y notas, sobre ComidaEditorStore.
 * Vacía, explica en tres pasos cómo registrar la comida. Se usa en la
 * columna derecha del registro y en el bottom sheet de móvil (con el inyector del registro, para
 * compartir el mismo store).
 */
@Component({
  selector: 'app-comida-en-construccion',
  imports: [
    FormsModule,
    NsAlertComponent,
    LucideDynamicIcon,
    NsInputDirective,
    LineaAlimentoComponent,
    TotalesComidaComponent,
  ],
  template: `
    @if (editor.noEditables().length) {
      <ns-alert type="info">
        No se pueden editar aquí: {{ editor.noEditables().join(', ') }}. Si guardas, se quitarán de la comida.
      </ns-alert>
    }

    @if (editor.vacia()) {
      <!-- Estado inicial: qué hacer para registrar la comida. -->
      <div class="ns-cec__vacia">
        <span class="ns-cec__vacia-icono" aria-hidden="true"><svg lucideIcon="utensils" [size]="24"></svg></span>
        <p class="ns-cec__vacia-titulo" role="heading" [attr.aria-level]="nivelTitulo() + 1">
          Busca un alimento para empezar
        </p>
        <ol class="ns-cec__pasos" role="list">
          <li><span class="ns-cec__paso ns-tnum">1</span>Busca, escanea o haz una foto del plato.</li>
          <li><span class="ns-cec__paso ns-tnum">2</span>Ajusta la cantidad de cada alimento.</li>
          <li><span class="ns-cec__paso ns-tnum">3</span>Revisa las calorías y guarda la comida.</li>
        </ol>
      </div>
    } @else {
      <app-totales-comida class="ns-cec__totales" [totales]="editor.estimacion()" />
      <ul class="ns-cec__lineas" role="list" aria-label="Alimentos de la comida">
        @for (linea of editor.lineas(); track linea.alimento.id ?? linea.codigoBarras; let i = $index) {
          <li>
            <app-linea-alimento
              [linea]="linea"
              [error]="errorDe(i)"
              (cantidad)="editor.cambiarCantidad(i, $event)"
              (unidad)="editor.cambiarUnidad(i, $event)"
              (quitar)="editor.quitar(i)"
            />
          </li>
        }
      </ul>
    }

    <div class="ns-cec__notas">
      <label class="ns-cec__notas-etiqueta" [for]="idNotas">
        <svg lucideIcon="pencil" [size]="14" aria-hidden="true"></svg>
        Notas <span class="ns-cec__opcional">· opcional</span>
      </label>
      <textarea
        nsInput
        rows="2"
        [id]="idNotas"
        [maxlength]="maxNotas"
        [ngModel]="editor.notas()"
        (ngModelChange)="editor.cambiarNotas($event)"
        placeholder="p. ej. con aceite de oliva, sin sal"
        [descritoPor]="idContador"
      ></textarea>
      <span class="ns-cec__contador ns-tnum" [id]="idContador"
        >{{ editor.notas().length }} de {{ maxNotas }} caracteres</span
      >
    </div>
  `,
  styles: `
    @use '../../../shared/ui/form/campo';

    :host {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-4);
    }
    .ns-cec__vacia {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--ns-space-3);
      padding: var(--ns-space-6) var(--ns-space-4);
      border: 1px dashed var(--ns-brand-border);
      border-radius: var(--ns-radius-lg);
      background: var(--ns-surface-tile);
      text-align: center;
    }
    .ns-cec__vacia-icono {
      display: grid;
      place-items: center;
      width: 56px;
      height: 56px;
      border: 1px solid var(--ns-brand-border);
      border-radius: 50%;
      background: radial-gradient(closest-side, rgba(50, 213, 131, 0.22), rgba(50, 213, 131, 0.06));
      color: var(--ns-brand);
    }
    .ns-cec__vacia-titulo {
      margin: 0;
      font: 800 1rem/1.5rem var(--ns-font-display);
    }
    .ns-cec__pasos {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-2);
      margin: 0;
      padding: 0;
      list-style: none;
      text-align: start;
      li {
        display: flex;
        align-items: center;
        gap: var(--ns-space-2);
        color: var(--ns-text-secondary);
        font-size: 0.8125rem;
      }
    }
    .ns-cec__paso {
      display: grid;
      flex-shrink: 0;
      place-items: center;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
      font: 800 0.6875rem/1 var(--ns-font-body);
    }
    .ns-cec__lineas {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .ns-cec__notas {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-1);
      textarea {
        @include campo.caja;
        height: auto;
        min-height: 64px;
        padding-block: var(--ns-space-2);
        border-color: var(--ns-border-tinted);
        background: rgba(5, 13, 10, 0.6);
        resize: vertical;
      }
    }
    .ns-cec__notas-etiqueta {
      display: flex;
      align-items: center;
      gap: var(--ns-space-1);
      color: var(--ns-text-secondary);
      font: 600 0.6875rem/1rem var(--ns-font-body);
      letter-spacing: 0.05em;
      text-transform: uppercase;
      svg {
        color: var(--ns-brand);
      }
    }
    .ns-cec__opcional {
      color: var(--ns-text-tertiary);
      font-weight: 500;
      letter-spacing: 0;
      text-transform: none;
    }
    .ns-cec__contador {
      align-self: flex-end;
      color: var(--ns-text-tertiary);
      font-size: 0.6875rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComidaEnConstruccionComponent {
  readonly nivelTitulo = input(2, { transform: numberAttribute });

  protected readonly editor = inject(ComidaEditorStore);
  protected readonly maxNotas = MAX_NOTAS;
  protected readonly idNotas = idUnico('ns-cec-notas');
  protected readonly idContador = idUnico('ns-cec-contador');

  protected errorDe(indice: number): string | null {
    if (this.editor.lineasSinCantidad().includes(indice)) return 'Indica una cantidad mayor que 0.';
    return this.editor.erroresLineas().get(indice) ?? null;
  }
}
