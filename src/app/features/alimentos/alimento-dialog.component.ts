import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { hasModifierKey } from '@angular/cdk/keycodes';
import { ChangeDetectionStrategy, Component, computed, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideDynamicIcon } from '@lucide/angular';

import type { AlimentoResponse } from '@core/models';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsConfirmService } from '@shared/ui/overlay/confirm.service';
import { NS_DIALOG_CONTEXTO } from '@shared/ui/overlay/dialog.service';
import { AlimentoFormComponent } from './alimento-form.component';

export interface DatosDialogoAlimento {
  /** Alimento que se edita; null para crear uno nuevo. */
  alimento: AlimentoResponse | null;
}

/**
 * Crear o editar un alimento propio (DESIGN.md «Mis alimentos» › «Formulario»). Se abre con
 * NsDialogService (size 'xl'): diálogo centrado de 960 px en ordenador y bottom sheet en móvil.
 * Cabecera y pie fijos, cuerpo con scroll y el isotipo de marca de agua:
 *
 * - Cabecera: icono, título (nombre accesible del diálogo), subtítulo y cerrar.
 * - Pie: progreso de los obligatorios (o lo que falta por revisar), «Cancelar» y el CTA verde.
 *
 * Se cierra con el alimento guardado. Escape, el fondo, «Cancelar» y la «×» piden confirmación si
 * hay cambios sin guardar; mientras se guarda no se puede cerrar.
 */
@Component({
  selector: 'app-alimento-dialog',
  imports: [AlimentoFormComponent, LucideDynamicIcon, NsButtonComponent],
  template: `
    <section class="ns-ad" [class.ns-ad--sheet]="sheet">
      <img class="ns-ad__marca-agua" src="marca/logo-watermark.svg" alt="" aria-hidden="true" />
      @if (sheet) {
        <span class="ns-ad__asa" aria-hidden="true"></span>
      }

      <header class="ns-ad__cabecera">
        <span class="ns-ad__icono" aria-hidden="true">
          <svg [lucideIcon]="editando ? 'pencil' : 'apple'" [size]="20"></svg>
        </span>
        <div class="ns-ad__titulos">
          <p class="ns-ad__overline">{{ editando ? 'Editar' : 'Nuevo' }} · Mis alimentos</p>
          <h2 class="ns-ad__titulo" [id]="idTitulo">{{ editando ? 'Editar alimento' : 'Crear alimento' }}</h2>
          <p class="ns-ad__subtitulo">
            @if (editando; as a) {
              {{ a.nombre }}
            } @else {
              Añádelo una vez y regístralo en tus comidas cuando quieras.
            }
          </p>
        </div>
        <button
          type="button"
          class="ns-ad__cerrar"
          aria-label="Cerrar sin guardar"
          [disabled]="enviando()"
          (click)="intentarCerrar()"
        >
          <svg lucideIcon="x" [size]="20" aria-hidden="true"></svg>
        </button>
      </header>

      <div class="ns-ad__cuerpo">
        <app-alimento-form [alimento]="editando" (guardado)="ref.close($event)" />
      </div>

      <footer class="ns-ad__pie">
        <div class="ns-ad__estado" [class.ns-ad__estado--error]="porRevisar()" aria-live="polite">
          @if (enviando()) {
            <span class="ns-ad__estado-texto">Guardando el alimento…</span>
          } @else if (porRevisar(); as n) {
            <svg lucideIcon="triangle-exclamation-point" [size]="16" aria-hidden="true"></svg>
            <span class="ns-ad__estado-texto">{{ n === 1 ? '1 campo por revisar' : n + ' campos por revisar' }}</span>
          } @else if (listo()) {
            <svg lucideIcon="circle-check" [size]="16" aria-hidden="true"></svg>
            <span class="ns-ad__estado-texto">Todo listo para guardar</span>
          } @else {
            <span class="ns-ad__progreso" aria-hidden="true">
              <span class="ns-ad__progreso-barra" [style.width.%]="porcentaje()"></span>
            </span>
            <span class="ns-ad__estado-texto ns-tnum">
              {{ progreso().completos }} de {{ progreso().total }} obligatorios
            </span>
          }
        </div>
        <button
          nsButton
          type="button"
          variant="secondary"
          class="ns-ad__cancelar"
          [disabled]="enviando()"
          (click)="intentarCerrar()"
        >
          Cancelar
        </button>
        <button
          nsButton
          type="submit"
          class="ns-ad__cta"
          [icon]="editando ? 'check' : 'plus'"
          [attr.form]="formulario().idFormulario"
          [loading]="enviando()"
        >
          {{ enviando() ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear alimento' }}
        </button>
      </footer>
    </section>
  `,
  styleUrl: './alimento-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlimentoDialogComponent {
  protected readonly ref = inject<DialogRef<AlimentoResponse, AlimentoDialogComponent>>(DialogRef);
  private readonly contexto = inject(NS_DIALOG_CONTEXTO, { optional: true });
  private readonly confirmacion = inject(NsConfirmService);

  protected readonly editando = inject<DatosDialogoAlimento>(DIALOG_DATA, { optional: true })?.alimento ?? null;
  /** Bottom sheet en móvil; el id del título es el aria-labelledby del diálogo. */
  protected readonly sheet = this.contexto?.sheet ?? false;
  protected readonly idTitulo = this.contexto?.idTitulo ?? 'ns-alimento-dialog-titulo';

  protected readonly formulario = viewChild.required(AlimentoFormComponent);
  protected readonly enviando = computed(() => this.formulario().enviando());
  protected readonly progreso = computed(() => this.formulario().progreso());
  protected readonly porRevisar = computed(() => this.formulario().porRevisar());
  protected readonly listo = computed(() => this.progreso().completos === this.progreso().total);
  protected readonly porcentaje = computed(() => (this.progreso().completos / this.progreso().total) * 100);

  private confirmando = false;

  constructor() {
    // Con disableClose el CDK no cierra solo: Escape y el fondo pasan por la confirmación.
    this.ref.backdropClick.pipe(takeUntilDestroyed()).subscribe(() => void this.intentarCerrar());
    this.ref.keydownEvents.pipe(takeUntilDestroyed()).subscribe((evento) => {
      if (evento.key === 'Escape' && !hasModifierKey(evento)) {
        evento.preventDefault();
        void this.intentarCerrar();
      }
    });
  }

  protected async intentarCerrar(): Promise<void> {
    if (this.enviando() || this.confirmando) return;
    if (this.formulario().tieneCambios()) {
      this.confirmando = true;
      const descartar = await this.confirmacion.confirmar({
        titulo: '¿Descartar los cambios?',
        mensaje: 'Lo que has escrito en este alimento se perderá.',
        textoConfirmar: 'Descartar',
        textoCancelar: 'Seguir editando',
        peligro: true,
      });
      this.confirmando = false;
      if (!descartar) return;
    }
    this.ref.close();
  }
}
