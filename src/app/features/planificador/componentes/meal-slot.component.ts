import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  inject,
  input,
} from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';
import type { ComidaPlanificadaResponse } from '@core/models';
import { hoyLocal, sumarDias } from '@core/util/fechas';
import { GramosPipe } from '@shared/pipes/gramos.pipe';
import { formatearNumero } from '@shared/pipes/formato';
import { KcalPipe } from '@shared/pipes/kcal.pipe';
import { PlanificadorEditor } from '../planificador-editor';
import { NsRecipeImageComponent } from '@shared/ui/data/recipe-image.component';

/**
 * Comida planificada (meal-slot, DESIGN.md «Planificador» › «Tarjeta de comida»): miniatura (imagen
 * de la receta o el icono de la franja), nombre, kcal en píldora verde, P/HC/G y estado: Consumida
 * (verde, con check), Pendiente o Bloqueada. Toda la tarjeta abre el detalle de la comida.
 *
 * Menú de acciones (⋯, visible al pasar el ratón o con el teclado; siempre en pantallas táctiles):
 * Ver detalle, Sustituir, Regenerar comida, Pedir sugerencia IA, Bloquear/Desbloquear, Mover a…,
 * Registrar como consumida, Ver receta, Añadir ingredientes a la lista y Quitar (con
 * confirmación). Una consumida solo permite Ver detalle y Ver receta. Sin PlanificadorEditor (fuera
 * del planificador) no hay menú ni detalle.
 *
 * `compacta`: sin miniatura ni macros, para la rejilla semanal estrecha.
 */
@Component({
  selector: 'app-meal-slot',
  imports: [NsRecipeImageComponent, CdkMenu, CdkMenuItem, CdkMenuTrigger, GramosPipe, KcalPipe, LucideDynamicIcon],
  template: `
    @let c = comida();
    <button
      type="button"
      class="ns-slot__abrir"
      [disabled]="!editor"
      [attr.aria-label]="c.receta.nombre + ', ' + (c.nutrientes.kcal | kcal) + ', ' + estadoTexto() + '. Ver detalle'"
      (click)="editor?.abrirDetalle(c)"
    >
      @if (!compacta()) {
        <span class="ns-slot__miniatura" aria-hidden="true">
          <ns-recipe-image
            [src]="c.receta.imagenUrl"
            [nombre]="c.receta.nombre"
            [categoria]="c.receta.categoria"
            tamano="mini"
            decorativa
          />
        </span>
      }
      <span class="ns-slot__cuerpo">
        <span class="ns-slot__nombre">{{ c.receta.nombre }}</span>
        <span class="ns-slot__cifras">
          <span class="ns-slot__kcal">{{ c.nutrientes.kcal | kcal }}</span>
          @if (!compacta()) {
            <span class="ns-slot__macro ns-slot__macro--p"
              ><abbr title="Proteína">P</abbr> {{ c.nutrientes.proteina | gramos }}</span
            >
            <span class="ns-slot__macro ns-slot__macro--hc"
              ><abbr title="Hidratos de carbono">HC</abbr> {{ c.nutrientes.carbohidratos | gramos }}</span
            >
            <span class="ns-slot__macro ns-slot__macro--g"
              ><abbr title="Grasa">G</abbr> {{ c.nutrientes.grasa | gramos }}</span
            >
          } @else {
            <span class="ns-slot__macro ns-slot__macro--p"
              ><abbr title="Proteína">P</abbr> {{ c.nutrientes.proteina | gramos }}</span
            >
          }
          @if (c.raciones !== 1) {
            <span class="ns-slot__raciones">{{ raciones() }} rac.</span>
          }
        </span>
        <span class="ns-slot__estado">
          @if (c.consumida) {
            <span class="ns-slot__chip ns-slot__chip--ok">
              <svg lucideIcon="circle-check" [size]="12" aria-hidden="true"></svg>Consumida
            </span>
          } @else {
            <span class="ns-slot__chip"><span class="ns-slot__punto" aria-hidden="true"></span>Pendiente</span>
          }
          @if (c.bloqueada) {
            <span class="ns-slot__chip ns-slot__chip--bloqueada">
              <svg lucideIcon="lock" [size]="12" aria-hidden="true"></svg>Bloqueada
            </span>
          }
        </span>
      </span>
    </button>

    @if (editor) {
      <button
        type="button"
        class="ns-slot__mas"
        [attr.aria-label]="'Acciones de ' + c.receta.nombre"
        [cdkMenuTriggerFor]="acciones"
      >
        <svg lucideIcon="ellipsis" [size]="16" aria-hidden="true"></svg>
      </button>
    }

    <ng-template #acciones>
      <div class="ns-menu" cdkMenu>
        <button type="button" class="ns-menu__item" cdkMenuItem (cdkMenuItemTriggered)="editor!.abrirDetalle(c)">
          <svg lucideIcon="eye" [size]="18" aria-hidden="true"></svg>
          Ver detalle
        </button>
        @if (!c.consumida) {
          <button type="button" class="ns-menu__item" cdkMenuItem (cdkMenuItemTriggered)="sustituir()">
            <svg lucideIcon="arrow-up-down" [size]="18" aria-hidden="true"></svg>
            Sustituir
          </button>
          <button type="button" class="ns-menu__item" cdkMenuItem (cdkMenuItemTriggered)="editor!.regenerarComida(c)">
            <svg lucideIcon="refresh-cw" [size]="18" aria-hidden="true"></svg>
            Regenerar comida
          </button>
          <button type="button" class="ns-menu__item" cdkMenuItem (cdkMenuItemTriggered)="editor!.abrirSugerencia(c)">
            <svg lucideIcon="sparkles" [size]="18" aria-hidden="true"></svg>
            Pedir sugerencia IA
          </button>
          <button type="button" class="ns-menu__item" cdkMenuItem (cdkMenuItemTriggered)="editor!.cambiarBloqueo(c)">
            <svg lucideIcon="lock" [size]="18" aria-hidden="true"></svg>
            {{ c.bloqueada ? 'Desbloquear' : 'Bloquear' }}
          </button>
          <button type="button" class="ns-menu__item" cdkMenuItem (cdkMenuItemTriggered)="editor!.abrirMover(c)">
            <svg lucideIcon="calendar" [size]="18" aria-hidden="true"></svg>
            Mover a…
          </button>
          <button
            type="button"
            class="ns-menu__item"
            cdkMenuItem
            [cdkMenuItemDisabled]="!registrable()"
            [attr.title]="registrable() ? null : 'Solo se pueden registrar comidas hasta mañana'"
            (cdkMenuItemTriggered)="editor!.abrirRegistrar(c)"
          >
            <svg lucideIcon="circle-check" [size]="18" aria-hidden="true"></svg>
            Registrar como consumida
          </button>
        }
        <button type="button" class="ns-menu__item" cdkMenuItem (cdkMenuItemTriggered)="editor!.verReceta(c)">
          <svg lucideIcon="chef-hat" [size]="18" aria-hidden="true"></svg>
          Ver receta
        </button>
        @if (!c.consumida) {
          <button type="button" class="ns-menu__item" cdkMenuItem (cdkMenuItemTriggered)="editor!.anadirALista(c)">
            <svg lucideIcon="shopping-basket" [size]="18" aria-hidden="true"></svg>
            Añadir ingredientes a la lista
          </button>
          <hr class="ns-menu__separador" />
          <button
            type="button"
            class="ns-menu__item ns-menu__item--peligro"
            cdkMenuItem
            (cdkMenuItemTriggered)="editor!.confirmarQuitar(c)"
          >
            <svg lucideIcon="trash" [size]="18" aria-hidden="true"></svg>
            Quitar
          </button>
        }
      </div>
    </ng-template>
  `,
  styleUrl: './meal-slot.component.scss',
  host: {
    class: 'ns-slot',
    '[class.ns-slot--consumida]': 'comida().consumida',
    '[class.ns-slot--bloqueada]': 'comida().bloqueada',
    '[class.ns-slot--compacta]': 'compacta()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MealSlotComponent {
  readonly comida = input.required<ComidaPlanificadaResponse>();
  readonly compacta = input(false, { transform: booleanAttribute });

  protected readonly editor = inject(PlanificadorEditor, { optional: true });
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Una comida registrada puede ser como mucho de mañana (docs/api/menus.md §6). */
  protected readonly registrable = computed(() => this.comida().fecha <= sumarDias(hoyLocal(), 1));
  protected readonly estadoTexto = computed(() => {
    const c = this.comida();
    const base = c.consumida ? 'consumida' : 'pendiente';
    return c.bloqueada ? `${base}, bloqueada` : base;
  });

  protected sustituir(): void {
    void this.editor?.abrirAlternativas(this.comida(), this.elemento.nativeElement);
  }

  /** Raciones en formato es-ES y sin decimales sobrantes: 2 → "2", 1.5 → "1,5", 1.25 → "1,25". */
  protected readonly raciones = computed(() => formatearRaciones(this.comida().raciones));
}

/** 2 → "2", 1.5 → "1,5", 1.25 → "1,25" (como mucho dos decimales). */
export function formatearRaciones(raciones: number): string {
  const decimales = Number.isInteger(raciones) ? 0 : Number.isInteger(raciones * 10) ? 1 : 2;
  return formatearNumero(raciones, decimales);
}
