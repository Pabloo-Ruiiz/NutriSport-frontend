import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon } from '@lucide/angular';

import type { TipoComida } from '@core/models';
import { ETIQUETAS_TIPO_COMIDA, ICONOS_TIPO_COMIDA, ORDEN_TIPOS_COMIDA } from '@core/models/etiquetas';
import { hoyLocal, sumarDias } from '@core/util/fechas';
import { idUnico } from '@shared/ui/form/control-campo';
import { NsInputDirective } from '@shared/ui/form/input.directive';
import { ComidaEditorStore } from './comida-editor.store';

/** Teclas del grupo de radio: avanzan o retroceden un tipo. */
const DELTAS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * Datos de la comida en el registro (DESIGN.md §7.6): fecha (como mucho mañana) y hora con su
 * icono, y el tipo de comida en ocho casillas con icono (la elegida, en verde y con check), sobre
 * ComidaEditorStore. El error de la fecha lo decide el registro (`errorFecha`); al cambiarla se
 * emite `fechaCambiada` para que lo limpie.
 */
@Component({
  selector: 'app-datos-comida',
  imports: [FormsModule, LucideDynamicIcon, NsInputDirective],
  template: `
    <div class="ns-dc__fila">
      <label class="ns-dc__campo">
        <span class="ns-dc__etiqueta">Fecha <span class="ns-dc__obligatorio" aria-hidden="true">*</span></span>
        <span class="ns-dc__caja">
          <svg class="ns-dc__icono" lucideIcon="calendar" [size]="18" aria-hidden="true"></svg>
          <input
            nsInput
            type="date"
            required
            [max]="fechaMaxima"
            [ngModel]="editor.fecha()"
            (ngModelChange)="editor.cambiarFecha($event); fechaCambiada.emit()"
            [invalido]="!!errorFecha()"
            [descritoPor]="idErrorFecha"
          />
        </span>
      </label>
      <label class="ns-dc__campo">
        <span class="ns-dc__etiqueta">Hora</span>
        <span class="ns-dc__caja">
          <svg class="ns-dc__icono" lucideIcon="clock" [size]="18" aria-hidden="true"></svg>
          <input nsInput type="time" [ngModel]="editor.hora()" (ngModelChange)="editor.cambiarHora($event)" />
        </span>
      </label>
    </div>
    <p class="ns-dc__error" [id]="idErrorFecha" [hidden]="!errorFecha()">
      <svg lucideIcon="triangle-exclamation-point" [size]="14" aria-hidden="true"></svg>
      {{ errorFecha() }}
    </p>

    <div class="ns-dc__tipos-cabecera">
      <span class="ns-dc__etiqueta" [id]="idTipo"
        >Tipo de comida <span class="ns-dc__obligatorio" aria-hidden="true">*</span></span
      >
      <span class="ns-dc__tipo-actual">{{ etiqueta(editor.tipoComida()) }}</span>
    </div>
    <div class="ns-dc__tipos" role="radiogroup" [attr.aria-labelledby]="idTipo">
      @for (t of tipos; track t) {
        @let marcado = editor.tipoComida() === t;
        <button
          type="button"
          role="radio"
          class="ns-dc__tipo"
          [attr.aria-checked]="marcado"
          [tabIndex]="marcado ? 0 : -1"
          (click)="editor.cambiarTipo(t)"
          (keydown)="alTeclear($event, t)"
        >
          <span class="ns-dc__tipo-icono" aria-hidden="true"><svg [lucideIcon]="iconos[t]" [size]="18"></svg></span>
          <span class="ns-dc__tipo-texto">{{ etiqueta(t) }}</span>
          @if (marcado) {
            <span class="ns-dc__check" aria-hidden="true"><svg lucideIcon="check" [size]="11"></svg></span>
          }
        </button>
      }
    </div>
  `,
  styleUrl: './datos-comida.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatosComidaComponent {
  readonly errorFecha = input<string | null>(null);
  readonly fechaCambiada = output<void>();

  protected readonly editor = inject(ComidaEditorStore);
  protected readonly fechaMaxima = sumarDias(hoyLocal(), 1);
  protected readonly tipos = ORDEN_TIPOS_COMIDA;
  protected readonly iconos = ICONOS_TIPO_COMIDA;
  protected readonly idTipo = idUnico('ns-dc-tipo');
  /** Id fijo: el registro enlaza el mensaje con la fecha (y los tests lo buscan). */
  protected readonly idErrorFecha = 'ns-registro-error-fecha';

  protected etiqueta(tipo: TipoComida): string {
    return ETIQUETAS_TIPO_COMIDA[tipo];
  }

  /** Grupo de radio (patrón ARIA): las flechas cambian el tipo y mueven el foco. */
  protected alTeclear(evento: KeyboardEvent, actual: TipoComida): void {
    const delta = DELTAS[evento.key];
    if (!delta) return;
    evento.preventDefault();
    const i = (this.tipos.indexOf(actual) + delta + this.tipos.length) % this.tipos.length;
    this.editor.cambiarTipo(this.tipos[i]);
    const grupo = (evento.target as HTMLElement).parentElement;
    setTimeout(() => grupo?.querySelectorAll<HTMLButtonElement>('button')[i]?.focus());
  }
}
