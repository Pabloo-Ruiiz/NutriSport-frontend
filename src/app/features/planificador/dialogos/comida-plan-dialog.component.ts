import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { LucideDynamicIcon } from '@lucide/angular';
import { Subscription } from 'rxjs';

import type { ComidaPlanificadaResponse, RecetaResponse } from '@core/models';
import { ETIQUETAS_DIFICULTAD, ETIQUETAS_TIPO_COMIDA, ICONOS_TIPO_COMIDA } from '@core/models/etiquetas';
import { RecetasService } from '@core/services/recetas.service';
import { hoyLocal, sumarDias } from '@core/util/fechas';
import { formatearFecha, formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsSkeletonComponent } from '@shared/ui/feedback/skeleton.component';
import { NsQuantityInputComponent } from '@shared/ui/form/quantity-input.component';
import { NsPanelMarcaComponent } from '@shared/ui/overlay/panel-marca.component';
import { formatearRaciones } from '../componentes/meal-slot.component';
import { PlanificadorEditor } from '../planificador-editor';
import { PlanificadorStore } from '../planificador.store';
import { NsRecipeImageComponent } from '@shared/ui/data/recipe-image.component';

export interface ComidaPlanData {
  comidaId: string;
  /** La comida al abrir; después se sigue la del store (cambia al editarla). */
  inicial: ComidaPlanificadaResponse;
}

/**
 * Detalle de una comida planificada (DESIGN.md «Planificador» › «Detalle de la comida»): receta,
 * nutrientes de las raciones planificadas, raciones editables (PUT, el servidor recalcula),
 * ingredientes escalados, preparación y acciones (registrar, sustituir, regenerar, bloquear, mover,
 * añadir a la lista y quitar). Sigue la comida en el store: si se quita o desaparece, se cierra.
 */
@Component({
  selector: 'app-comida-plan-dialog',
  imports: [
    NsRecipeImageComponent,
    FormsModule,
    LucideDynamicIcon,
    NsButtonComponent,
    NsPanelMarcaComponent,
    NsQuantityInputComponent,
    NsSkeletonComponent,
  ],
  templateUrl: './comida-plan-dialog.component.html',
  styleUrl: './comida-plan-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComidaPlanDialogComponent {
  protected readonly ref = inject(DialogRef);
  private readonly datos = inject<ComidaPlanData>(DIALOG_DATA);
  private readonly store = inject(PlanificadorStore);
  protected readonly editor = inject(PlanificadorEditor);
  private readonly recetas = inject(RecetasService);

  protected readonly n = formatearNumero;

  /** La comida tal como está ahora en el menú (o la inicial mientras no haya menú). */
  protected readonly comida = computed<ComidaPlanificadaResponse | null>(() => {
    const menu = this.store.menu();
    if (!menu) return this.datos.inicial;
    return menu.dias.flatMap((d) => d.comidas).find((c) => c.id === this.datos.comidaId) ?? null;
  });

  protected readonly franja = computed(() => this.comida()?.tipoComida ?? 'OTRO');
  protected readonly icono = computed(() => ICONOS_TIPO_COMIDA[this.franja()]);
  protected readonly overline = computed(() => {
    const c = this.comida() ?? this.datos.inicial;
    return `${formatearFecha(c.fecha, 'diaMes')} · ${ETIQUETAS_TIPO_COMIDA[c.tipoComida ?? 'OTRO']}`;
  });
  protected readonly estado = computed(() => {
    const c = this.comida();
    if (!c) return '';
    if (c.consumida) return 'Consumida · ya está en tus comidas';
    return c.bloqueada ? 'Pendiente · bloqueada al regenerar' : 'Pendiente de registrar';
  });
  /** Una comida registrada puede ser como mucho de mañana. */
  protected readonly registrable = computed(() => (this.comida()?.fecha ?? '') <= sumarDias(hoyLocal(), 1));

  // ---- Raciones
  protected readonly raciones = signal(this.datos.inicial.raciones);
  protected readonly racionesCambiadas = computed(() => {
    const c = this.comida();
    return !!c && this.raciones() !== null && this.raciones() > 0 && this.raciones() !== c.raciones;
  });
  /** Nutrientes previstos con las raciones escritas (proporcionales); los definitivos los da el servidor. */
  protected readonly nutrientes = computed(() => {
    const c = this.comida() ?? this.datos.inicial;
    const factor = this.racionesCambiadas() ? this.raciones() / c.raciones : 1;
    return {
      kcal: c.nutrientes.kcal * factor,
      proteina: c.nutrientes.proteina * factor,
      carbohidratos: c.nutrientes.carbohidratos * factor,
      grasa: c.nutrientes.grasa * factor,
    };
  });
  protected readonly formatearRaciones = formatearRaciones;

  // ---- Receta (ingredientes y preparación, escalados a las raciones de la comida)
  protected readonly receta = signal<RecetaResponse | null>(null);
  protected readonly cargandoReceta = signal(false);
  protected readonly errorReceta = signal(false);
  protected readonly dificultad = computed(() => {
    const d = this.receta()?.dificultad;
    return d ? ETIQUETAS_DIFICULTAD[d] : null;
  });
  private peticion?: Subscription;

  constructor() {
    // Si la comida desaparece del menú (quitada, día regenerado…), el detalle se cierra.
    effect(() => {
      if (this.store.menu() && !this.comida()) untracked(() => this.ref.close());
    });
    // Receta para la receta y las raciones actuales de la comida.
    effect(() => {
      const c = this.comida();
      if (!c) return;
      const clave = `${c.receta.id}|${c.raciones}`;
      untracked(() => {
        this.raciones.set(c.raciones);
        this.cargarReceta(c, clave);
      });
    });
    this.ref.closed.pipe(takeUntilDestroyed()).subscribe(() => this.peticion?.unsubscribe());
  }

  private ultimaClave = '';

  protected cargarReceta(c: ComidaPlanificadaResponse | null = this.comida(), clave = ''): void {
    if (!c?.receta.id) return;
    if (clave && clave === this.ultimaClave) return;
    this.ultimaClave = clave || this.ultimaClave;
    this.peticion?.unsubscribe();
    this.cargandoReceta.set(true);
    this.errorReceta.set(false);
    this.peticion = this.recetas.detalle(c.receta.id, c.raciones).subscribe({
      next: (receta) => {
        this.receta.set(receta);
        this.cargandoReceta.set(false);
      },
      error: () => {
        this.errorReceta.set(true);
        this.cargandoReceta.set(false);
      },
    });
  }

  protected aplicarRaciones(): void {
    const c = this.comida();
    if (c && this.racionesCambiadas()) void this.editor.cambiarRaciones(c, this.raciones());
  }

  protected restaurarRaciones(): void {
    const c = this.comida();
    if (c) this.raciones.set(c.raciones);
  }

  protected registrar(): void {
    const c = this.comida();
    if (c && !c.consumida) void this.editor.abrirRegistrar(c);
  }

  protected sustituir(): void {
    const c = this.comida();
    if (!c) return;
    this.ref.close();
    void this.editor.abrirAlternativas(c, null);
  }

  protected regenerar(): void {
    const c = this.comida();
    if (c) void this.editor.regenerarComida(c);
  }

  protected bloquear(): void {
    const c = this.comida();
    if (c) void this.editor.cambiarBloqueo(c);
  }

  protected mover(): void {
    const c = this.comida();
    if (c) void this.editor.abrirMover(c);
  }

  protected anadirALista(): void {
    const c = this.comida();
    if (c) this.editor.anadirALista(c);
  }

  protected quitar(): void {
    const c = this.comida();
    if (c) void this.editor.confirmarQuitar(c);
  }

  protected verReceta(): void {
    const c = this.comida();
    if (!c) return;
    this.ref.close();
    this.editor.verReceta(c);
  }
}
