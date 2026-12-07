import { ChangeDetectionStrategy, Component, booleanAttribute, input, output } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { AlimentoResponse } from '@core/models';
import { ETIQUETAS_PREPARACION } from '@core/models/etiquetas';
import { NsSourceBadgeComponent } from '@shared/ui/data/source-badge.component';
import { cifra, codigoBarras, inicial, unidad100 } from '../alimentos-admin';
import { MenuAlimentoComponent } from './menu-alimento.component';

/**
 * Tarjeta de un alimento (móvil y tableta): cabecera con la inicial, el nombre (abre la ficha), la
 * marca y la categoría y el estado; cuatro cifras iguales por 100 g/ml (kcal y macros); origen y
 * alérgenos y código de barras; y las acciones a 44 px, en el orden de la tabla: Ver ficha ·
 * Alérgenos · ⋯ (con Editar y, al final, Eliminar).
 */
@Component({
  selector: 'app-tarjeta-alimento',
  imports: [LucideDynamicIcon, NsSourceBadgeComponent, MenuAlimentoComponent],
  template: `
    @let a = alimento();
    <header class="ns-tj__cabecera">
      <span class="ns-tj__inicial" aria-hidden="true">{{ inicial(a.nombre) }}</span>
      <span class="ns-tj__textos">
        <button type="button" class="ns-tj__nombre" (click)="ver.emit()">
          {{ a.nombre }}<span class="ns-sr-only">: ver ficha</span>
        </button>
        <span class="ns-tj__sub">
          {{ a.marca ? a.marca + ' · ' : '' }}{{ a.categoriaNombre ?? 'Sin categoría' }}
          @if (a.preparacion) {
            · {{ preparaciones[a.preparacion] }}
          }
        </span>
      </span>
      <span class="ns-tj__estado" [class.ns-tj__estado--activo]="a.activo">
        <span class="ns-pa-punto" aria-hidden="true"></span>{{ a.activo ? 'Activo' : 'Desactivado' }}
      </span>
    </header>

    <dl class="ns-tj__cifras" [attr.aria-label]="'Por ' + unidad100(a)">
      <div class="ns-tj__cifra ns-tj__cifra--kcal">
        <dt>kcal</dt>
        <dd>{{ cifra(a.kcal100) }}</dd>
      </div>
      <div class="ns-tj__cifra ns-tj__cifra--p">
        <dt>Prot.</dt>
        <dd>{{ cifra(a.proteinas100) }} g</dd>
      </div>
      <div class="ns-tj__cifra ns-tj__cifra--c">
        <dt>Hidr.</dt>
        <dd>{{ cifra(a.carbohidratos100) }} g</dd>
      </div>
      <div class="ns-tj__cifra ns-tj__cifra--g">
        <dt>Grasa</dt>
        <dd>{{ cifra(a.grasas100) }} g</dd>
      </div>
    </dl>

    <div class="ns-tj__meta">
      <ns-source-badge [fuente]="a.fuente" />
      <span class="ns-pa-pill">
        @if (a.visibilidad === 'PRIVADO') {
          <svg lucideIcon="lock" [size]="12" aria-hidden="true"></svg>Privado
        } @else {
          Público
        }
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
        {{ a.alergenosRevisados ? 'Revisados' : 'Sin revisar' }}
      </span>
      @if (codigoBarras(a); as codigo) {
        <span class="ns-pa-pill ns-tj__codigo">
          <svg lucideIcon="scan-barcode" [size]="12" aria-hidden="true"></svg>
          <span class="ns-sr-only">Código de barras </span>{{ codigo }}
        </span>
      }
      <span class="ns-tj__unidad">por {{ unidad100(a) }}</span>
    </div>

    <footer class="ns-tj__acciones">
      <button type="button" class="ns-tj__accion ns-tj__accion--icono" title="Ver ficha" (click)="ver.emit()">
        <svg lucideIcon="eye" [size]="18" aria-hidden="true"></svg>
        <span class="ns-sr-only">Ver ficha de {{ a.nombre }}</span>
      </button>
      <button
        type="button"
        class="ns-tj__accion"
        [class.ns-tj__accion--aviso]="!a.alergenosRevisados"
        (click)="revisar.emit()"
      >
        <svg lucideIcon="shield-check" [size]="18" aria-hidden="true"></svg>
        Alérgenos<span class="ns-sr-only"> de {{ a.nombre }}</span>
      </button>
      <app-menu-alimento
        [alimento]="a"
        [ocupado]="ocupado()"
        (ver)="ver.emit()"
        (editar)="editar.emit()"
        (revisar)="revisar.emit()"
        (eliminar)="eliminar.emit()"
      />
    </footer>
  `,
  styleUrl: './tarjeta-alimento.component.scss',
  host: {
    class: 'ns-tj',
    role: 'listitem',
    '[class.ns-tj--inactiva]': '!alimento().activo',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TarjetaAlimentoComponent {
  readonly alimento = input.required<AlimentoResponse>();
  readonly ocupado = input(false, { transform: booleanAttribute });

  readonly ver = output<void>();
  readonly editar = output<void>();
  readonly revisar = output<void>();
  readonly eliminar = output<void>();

  protected readonly cifra = cifra;
  protected readonly inicial = inicial;
  protected readonly unidad100 = unidad100;
  protected readonly codigoBarras = codigoBarras;
  protected readonly preparaciones = ETIQUETAS_PREPARACION;
}
