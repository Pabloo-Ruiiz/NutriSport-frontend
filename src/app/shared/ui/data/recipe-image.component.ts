import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input, linkedSignal } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { CreditoImagen } from '@core/models';
import { portadaReceta } from './portada-receta';

export type TamanoImagenReceta = 'mini' | 'tarjeta' | 'grande';

const ICONO: Record<TamanoImagenReceta, { principal: number; secundario: number }> = {
  mini: { principal: 20, secundario: 0 },
  tarjeta: { principal: 44, secundario: 18 },
  grande: { principal: 64, secundario: 24 },
};

/**
 * Imagen de una receta (DESIGN.md «Recetas» › «Portadas»): la foto si la tiene y carga; si no tiene
 * o falla, una portada ilustrada propia de la receta (`portadaReceta`): el ingrediente principal en
 * un plato, hasta dos más alrededor y el color de su grupo (proteína, hidratos, verdura, lácteo,
 * fruta) sobre la superficie verdosa de marca. Llena su contenedor: quien la usa fija el tamaño.
 *
 *   <ns-recipe-image [src]="r.imagenUrl" [nombre]="r.nombre" [categoria]="r.categoria" tamano="tarjeta" />
 */
@Component({
  selector: 'ns-recipe-image',
  imports: [LucideDynamicIcon],
  template: `
    @if (src() && !fallo()) {
      <img
        class="ns-ri__foto"
        [src]="src()"
        [alt]="decorativa() ? '' : nombre()"
        loading="lazy"
        decoding="async"
        (error)="fallo.set(true)"
      />
      @if (credito(); as c) {
        <p class="ns-ri__credito">
          @if (c.autor || c.autorUrl) {
            Foto:
            @if (c.autorUrl) {
              <a [href]="c.autorUrl" target="_blank" rel="noopener">{{ c.autor ?? 'autor' }}</a>
            } @else {
              {{ c.autor }}
            }
            ·
          }
          @if (c.fuenteUrl) {
            <a [href]="c.fuenteUrl" target="_blank" rel="noopener"
              >{{ c.fuente }}<span class="ns-sr-only"> (se abre en una pestaña nueva)</span></a
            >
          } @else {
            {{ c.fuente }}
          }
        </p>
      }
    } @else {
      @let p = portada();
      <div
        class="ns-ri__portada"
        [class]="
          'ns-ri__portada ns-ri__portada--' +
          p.grupo +
          ' ns-ri__portada--v' +
          p.variante +
          ' ns-ri__portada--' +
          tamano()
        "
        [attr.role]="decorativa() ? null : 'img'"
        [attr.aria-label]="decorativa() ? null : 'Ilustración de ' + nombre()"
      >
        <span class="ns-ri__patron" aria-hidden="true"></span>
        <span class="ns-ri__plato" aria-hidden="true">
          <svg [lucideIcon]="p.principal" [size]="iconos().principal" [strokeWidth]="1.6"></svg>
        </span>
        @if (iconos().secundario) {
          @for (s of p.secundarios; track s; let i = $index) {
            <span [class]="'ns-ri__extra ns-ri__extra--' + i" aria-hidden="true">
              <svg [lucideIcon]="s" [size]="iconos().secundario" [strokeWidth]="1.8"></svg>
            </span>
          }
        }
      </div>
    }
  `,
  styleUrl: './recipe-image.component.scss',
  host: { class: 'ns-ri' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NsRecipeImageComponent {
  readonly src = input<string | null | undefined>(null);
  readonly nombre = input.required<string>();
  readonly categoria = input<string | null | undefined>(null);
  readonly tamano = input<TamanoImagenReceta>('tarjeta');
  /** Autoría de la foto (Pexels) o «Imagen generada con IA»: se muestra sobre la foto, en la esquina. */
  readonly credito = input<CreditoImagen | null | undefined>(null);
  /** Sin texto alternativo (el nombre ya está al lado). */
  readonly decorativa = input(false, { transform: booleanAttribute });

  /** La foto no ha cargado: se vuelve a intentar si cambia la URL. */
  protected readonly fallo = linkedSignal({ source: this.src, computation: () => false });
  protected readonly portada = computed(() => portadaReceta(this.nombre(), this.categoria()));
  protected readonly iconos = computed(() => ICONO[this.tamano()]);
}
