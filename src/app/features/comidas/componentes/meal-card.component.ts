import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { RegistroComidaResponse } from '@core/models';
import { formatearNumero } from '@shared/pipes/formato';
import { NsCardComponent } from '@shared/ui/card/card.component';
import { NsBadgeComponent } from '@shared/ui/feedback/badge.component';
import { badgeOrigen, etiquetaTipo, horaCorta, iconoTipo, resumirAlimentos } from './comida-util';

/**
 * Tarjeta `meal` (DESIGN.md §5.5, §7.9): icono del tipo de comida en una miniatura verde, tipo,
 * hora y badge de procedencia con las kcal a la derecha; debajo, los alimentos resumidos a todo el
 * ancho y los chips de P/HC/G con una barra del reparto de la energía. Menú contextual (⋯).
 *
 *   <app-meal-card [comida]="c" (ver)="abrir($event)" (editar)="…" (duplicar)="…" (eliminar)="…" />
 *
 * Un clic en la tarjeta emite `ver`. El menú (⋯) ofrece Ver, Editar, Duplicar y Eliminar.
 */
@Component({
  selector: 'app-meal-card',
  imports: [CdkMenu, CdkMenuItem, CdkMenuTrigger, LucideDynamicIcon, NsBadgeComponent, NsCardComponent],
  template: `
    <ns-card class="ns-meal-tarjeta" padding="sm">
      <div class="ns-meal">
        <button type="button" class="ns-meal__abrir" (click)="ver.emit(comida())" [attr.aria-label]="etiquetaAbrir()">
          <span class="ns-meal__miniatura" aria-hidden="true">
            <svg [lucideIcon]="icono()" [size]="22"></svg>
          </span>
          <span class="ns-meal__textos">
            <span class="ns-meal__cabecera">
              <span class="ns-meal__tipo">{{ tipo() }}</span>
              @if (hora(); as hora) {
                <span class="ns-meal__hora ns-tnum">{{ hora }}</span>
              }
              @if (origen(); as origen) {
                <ns-badge [variant]="origen.variant" [icon]="origen.icono">{{ origen.texto }}</ns-badge>
              }
            </span>
            <span class="ns-meal__alimentos">{{ alimentos() }}</span>
            <span class="ns-meal__macros">
              <ns-badge variant="protein"><abbr title="Proteína">P</abbr> {{ g(comida().totales.proteina) }}</ns-badge>
              <ns-badge variant="carbs"
                ><abbr title="Hidratos de carbono">HC</abbr> {{ g(comida().totales.carbohidratos) }}</ns-badge
              >
              <ns-badge variant="fat"><abbr title="Grasa">G</abbr> {{ g(comida().totales.grasa) }}</ns-badge>
              <!-- Reparto de la energía entre los macros (decorativo: las cifras ya están en los chips). -->
              @if (reparto(); as r) {
                <span class="ns-meal__reparto" aria-hidden="true">
                  <span class="ns-meal__reparto-p" [style.flex-grow]="r.p"></span>
                  <span class="ns-meal__reparto-hc" [style.flex-grow]="r.hc"></span>
                  <span class="ns-meal__reparto-g" [style.flex-grow]="r.g"></span>
                </span>
              }
            </span>
          </span>
          <span class="ns-meal__kcal">
            <span class="ns-meal__kcal-cifra ns-tnum">{{ kcal() }}</span>
            <span class="ns-meal__unidad">&nbsp;kcal</span>
          </span>
        </button>

        <button
          type="button"
          class="ns-meal__menu"
          [cdkMenuTriggerFor]="menu"
          [attr.aria-label]="'Opciones de ' + etiquetaAbrir()"
        >
          <svg lucideIcon="ellipsis" [size]="20" aria-hidden="true"></svg>
        </button>
      </div>
    </ns-card>

    <ng-template #menu>
      <div class="ns-menu" cdkMenu>
        <button type="button" class="ns-menu__item" cdkMenuItem (cdkMenuItemTriggered)="ver.emit(comida())">
          <svg lucideIcon="eye" [size]="18" aria-hidden="true"></svg>
          Ver
        </button>
        <button type="button" class="ns-menu__item" cdkMenuItem (cdkMenuItemTriggered)="editar.emit(comida())">
          <svg lucideIcon="pencil" [size]="18" aria-hidden="true"></svg>
          Editar
        </button>
        <button type="button" class="ns-menu__item" cdkMenuItem (cdkMenuItemTriggered)="duplicar.emit(comida())">
          <svg lucideIcon="copy" [size]="18" aria-hidden="true"></svg>
          Duplicar
        </button>
        <hr class="ns-menu__separador" />
        <button
          type="button"
          class="ns-menu__item ns-menu__item--peligro"
          cdkMenuItem
          (cdkMenuItemTriggered)="eliminar.emit(comida())"
        >
          <svg lucideIcon="trash" [size]="18" aria-hidden="true"></svg>
          Eliminar
        </button>
      </div>
    </ng-template>
  `,
  styles: `
    @use 'components/menu';
    @use 'abstracts/breakpoints' as bp;

    :host {
      display: block;
    }
    // Superficie con matiz verde y borde que se aclara en verde al pasar por encima.
    .ns-meal-tarjeta {
      background: var(--ns-surface-tinted);
      transition: border-color var(--ns-duration-base) var(--ns-ease-out);
      &:hover {
        border-color: var(--ns-brand-border);
      }
    }
    .ns-meal {
      display: flex;
      align-items: flex-start;
      gap: var(--ns-space-1);
    }
    // Rejilla: icono | tipo, hora y origen | kcal; debajo, alimentos y macros a todo el ancho.
    .ns-meal__abrir {
      display: grid;
      flex: 1;
      grid-template-areas:
        'icono cabecera kcal'
        'icono alimentos alimentos'
        'icono macros macros';
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      column-gap: var(--ns-space-3);
      row-gap: var(--ns-space-1);
      min-width: 0;
      padding: 0;
      border: 0;
      border-radius: var(--ns-radius-md);
      background: transparent;
      color: var(--ns-text);
      font: inherit;
      text-align: left;
      cursor: pointer;
      &:focus-visible {
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: 4px;
      }
      &:hover .ns-meal__tipo {
        text-decoration: underline;
        text-decoration-color: var(--ns-brand);
        text-underline-offset: 3px;
      }
    }
    .ns-meal__textos {
      display: contents;
    }
    .ns-meal__miniatura {
      display: grid;
      grid-area: icono;
      align-self: start;
      place-items: center;
      width: 48px;
      height: 48px;
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-lg);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
      @include bp.up(md) {
        width: 52px;
        height: 52px;
      }
    }
    .ns-meal__cabecera {
      display: flex;
      flex-wrap: wrap;
      grid-area: cabecera;
      align-items: center;
      gap: var(--ns-space-1) var(--ns-space-2);
      min-width: 0;
    }
    .ns-meal__tipo {
      font: 700 0.9375rem/1.25rem var(--ns-font-display);
    }
    .ns-meal__hora {
      padding: 1px var(--ns-space-2);
      border-radius: var(--ns-radius-full);
      background: var(--ns-surface-muted);
      color: var(--ns-text-secondary);
      font-size: 0.75rem;
      font-weight: 600;
    }
    .ns-meal__alimentos {
      grid-area: alimentos;
      overflow: hidden;
      color: var(--ns-text-secondary);
      font-size: 0.8125rem;
      line-height: 1.125rem;
      text-overflow: ellipsis;
      white-space: nowrap;
      // Móvil: hasta dos líneas, en vez de cortarlo a la mitad.
      @include bp.down(md) {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        white-space: normal;
      }
    }
    .ns-meal__macros {
      display: flex;
      flex-wrap: wrap;
      grid-area: macros;
      align-items: center;
      gap: var(--ns-space-1);
      margin-top: 2px;
      abbr {
        text-decoration: none;
      }
    }
    .ns-meal__reparto {
      display: flex;
      flex: 1 1 64px;
      gap: 2px;
      max-width: 160px;
      height: 6px;
      margin-left: var(--ns-space-2);
      overflow: hidden;
      border-radius: var(--ns-radius-full);
      > span {
        flex-basis: 0;
        min-width: 3px;
        border-radius: var(--ns-radius-full);
      }
    }
    .ns-meal__reparto-p {
      background: var(--ns-data-protein);
    }
    .ns-meal__reparto-hc {
      background: var(--ns-data-carbs);
    }
    .ns-meal__reparto-g {
      background: var(--ns-data-fat);
    }
    .ns-meal__kcal {
      display: flex;
      grid-area: kcal;
      align-items: baseline;
    }
    .ns-meal__kcal-cifra {
      color: var(--ns-text);
      font: 800 1.125rem/1.5rem var(--ns-font-display);
      letter-spacing: -0.01em;
      @include bp.up(md) {
        font-size: 1.25rem;
      }
    }
    .ns-meal__unidad {
      color: var(--ns-text-tertiary);
      font-size: 0.75rem;
      font-weight: 500;
    }
    .ns-meal__menu {
      display: grid;
      flex-shrink: 0;
      place-items: center;
      width: 40px;
      height: 40px;
      margin: -8px -8px 0 0;
      @media (max-width: 767.98px) {
        width: 44px;
        height: 44px;
        margin: -10px -10px 0 0;
      }
      border: 0;
      border-radius: var(--ns-radius-md);
      background: transparent;
      color: var(--ns-text-secondary);
      cursor: pointer;
      transition:
        background-color var(--ns-duration-fast) var(--ns-ease-out),
        color var(--ns-duration-fast) var(--ns-ease-out);
      &:hover,
      &[aria-expanded='true'] {
        background: var(--ns-brand-bg);
        color: var(--ns-brand);
      }
      &:focus-visible {
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: 2px;
      }
    }

    @include menu.contextual;
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MealCardComponent {
  readonly comida = input.required<RegistroComidaResponse>();

  readonly ver = output<RegistroComidaResponse>();
  readonly editar = output<RegistroComidaResponse>();
  readonly duplicar = output<RegistroComidaResponse>();
  readonly eliminar = output<RegistroComidaResponse>();

  protected readonly tipo = computed(() => etiquetaTipo(this.comida()));
  protected readonly icono = computed(() => iconoTipo(this.comida()));
  protected readonly hora = computed(() => horaCorta(this.comida()));
  protected readonly origen = computed(() => badgeOrigen(this.comida().origen));
  protected readonly alimentos = computed(() => resumirAlimentos(this.comida().alimentos.map((a) => a.nombre)));
  protected readonly kcal = computed(() => formatearNumero(this.comida().totales.kcal));
  /** Energía de cada macro (P y HC a 4 kcal/g, G a 9 kcal/g) para la barra de reparto; null si no hay. */
  protected readonly reparto = computed(() => {
    const { proteina, carbohidratos, grasa } = this.comida().totales;
    const p = proteina * 4;
    const hc = carbohidratos * 4;
    const g = grasa * 9;
    return p + hc + g > 0 ? { p, hc, g } : null;
  });
  /** "Desayuno de las 08:30 (Foto): avena, leche y plátano, 450 kcal" para lectores de pantalla. */
  protected readonly etiquetaAbrir = computed(() => {
    const hora = this.hora();
    const origen = this.origen();
    return `${this.tipo()}${hora ? ` de las ${hora}` : ''}${origen ? ` (${origen.texto})` : ''}: ${this.alimentos()}, ${this.kcal()} kcal`;
  });

  protected g(valor: number): string {
    return `${formatearNumero(valor)} g`;
  }
}
