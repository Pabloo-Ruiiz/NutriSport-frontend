import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { AlimentoResponse } from '@core/models';
import { ETIQUETAS_PREPARACION } from '@core/models/etiquetas';
import { inicial } from '../alimentos-admin';

/**
 * Cabecera de identidad de un alimento, la misma en la ficha, en la revisión de alérgenos y en el
 * drawer de edición: casilla con la inicial, nombre, «marca · categoría · preparación» y las tres
 * píldoras de estado (activo, alérgenos, visibilidad). La marca de agua la pone la ventana
 * (styles/components/_ventana-alimento.scss). Píldoras en styles/components/_panel-admin.scss.
 */
@Component({
  selector: 'app-identidad-alimento',
  imports: [LucideDynamicIcon],
  template: `
    @let a = alimento();
    <span class="ns-ia__inicial" aria-hidden="true">{{ inicial() }}</span>
    <span class="ns-ia__identidad">
      <span class="ns-ia__nombre">{{ a.nombre }}</span>
      <span class="ns-ia__sub">{{ subtitulo() }}</span>
      <span class="ns-ia__pills">
        <span class="ns-pa-pill" [class.ns-pa-pill--ok]="a.activo">
          <span class="ns-pa-punto" aria-hidden="true"></span>{{ a.activo ? 'Activo' : 'Desactivado' }}
        </span>
        <span
          class="ns-pa-pill"
          [class.ns-pa-pill--ok]="a.alergenosRevisados"
          [class.ns-pa-pill--aviso]="!a.alergenosRevisados"
        >
          <svg
            [lucideIcon]="a.alergenosRevisados ? 'circle-check' : 'triangle-exclamation-point'"
            [size]="13"
            aria-hidden="true"
          ></svg>
          Alérgenos {{ a.alergenosRevisados ? 'revisados' : 'sin revisar' }}
        </span>
        <span class="ns-pa-pill">
          <svg [lucideIcon]="a.visibilidad === 'PRIVADO' ? 'lock' : 'users'" [size]="12" aria-hidden="true"></svg>
          {{ a.visibilidad === 'PRIVADO' ? 'Privado de un usuario' : 'Público' }}
        </span>
      </span>
    </span>
  `,
  styles: `
    :host {
      position: relative;
      isolation: isolate;
      display: flex;
      align-items: center;
      gap: var(--ns-space-4);
      overflow: hidden;
      padding: var(--ns-space-5);
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-xl);
      background: var(--ns-gradient-hero);
    }
    .ns-ia__inicial {
      display: inline-flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: 56px;
      height: 56px;
      border-radius: var(--ns-radius-lg);
      background: linear-gradient(145deg, var(--ns-leaf), var(--ns-action-primary));
      color: var(--ns-text-on-accent);
      font: 800 1.375rem/1 var(--ns-font-display);
    }
    .ns-ia__identidad {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: var(--ns-space-1);
      min-width: 0;
    }
    .ns-ia__nombre {
      font: 800 1.25rem/1.75rem var(--ns-font-display);
      letter-spacing: -0.01em;
      overflow-wrap: anywhere;
    }
    .ns-ia__sub {
      color: var(--ns-text-secondary);
      font-size: 0.875rem;
      line-height: 1.25rem;
    }
    .ns-ia__pills {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ns-space-2);
      margin-top: var(--ns-space-2);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IdentidadAlimentoComponent {
  readonly alimento = input.required<AlimentoResponse>();

  protected readonly inicial = computed(() => inicial(this.alimento().nombre));
  protected readonly subtitulo = computed(() => {
    const a = this.alimento();
    return [a.marca, a.categoriaNombre ?? 'Sin categoría', a.preparacion ? ETIQUETAS_PREPARACION[a.preparacion] : null]
      .filter(Boolean)
      .join(' · ');
  });
}
