import { DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { ComidasDiaResponse, RegistroComidaResponse } from '@core/models';
import { ETIQUETAS_TIPO_COMIDA, ICONOS_TIPO_COMIDA } from '@core/models/etiquetas';
import { ComidasService } from '@core/services/comidas.service';
import { aApiError } from '@core/util/api-error';
import { hoyLocal, sumarDias } from '@core/util/fechas';
import { formatearFecha, formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsSkeletonComponent } from '@shared/ui/feedback/skeleton.component';
import { NS_DIALOG_CONTEXTO } from '@shared/ui/overlay/dialog.service';

/** Días hacia atrás que se ofrecen para copiar. */
export const DIAS_COPIAR = 7;

interface DiaCopiar {
  fecha: string;
  titulo: string;
  comidas: RegistroComidaResponse[];
}

/**
 * "Copiar comida anterior" (DESIGN.md §7.6): comidas de los últimos 7 días (GET /comidas), la más
 * reciente primero, agrupadas por día (Hoy, Ayer…). Cada comida es una tarjeta con el icono del
 * tipo, la hora, los alimentos, las kcal y los macros; al elegirla se cierra con ella y el registro
 * copia sus alimentos.
 *
 * Estructura propia (cabecera y pie fijos, cuerpo con scroll, isotipo de marca de agua) sobre el
 * panel de NsDialogService: diálogo en ordenador, bottom sheet en móvil.
 */
@Component({
  selector: 'app-copiar-comida-dialog',
  imports: [LucideDynamicIcon, NsButtonComponent, NsSkeletonComponent],
  templateUrl: './copiar-comida-dialog.component.html',
  styleUrl: './copiar-comida-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CopiarComidaDialogComponent {
  protected readonly ref = inject<DialogRef<RegistroComidaResponse>>(DialogRef);
  private readonly comidasService = inject(ComidasService);
  private readonly contexto = inject(NS_DIALOG_CONTEXTO, { optional: true });

  /** Bottom sheet en móvil; el id del título es el aria-labelledby del diálogo. */
  protected readonly sheet = this.contexto?.sheet ?? false;
  protected readonly idTitulo = this.contexto?.idTitulo ?? 'ns-copiar-titulo';
  protected readonly diasCopiar = DIAS_COPIAR;
  protected readonly iconos = ICONOS_TIPO_COMIDA;

  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  private readonly dias = signal<ComidasDiaResponse[]>([]);

  /** Todas las comidas de los 7 días, de la más reciente a la más antigua. */
  protected readonly comidas = computed(() =>
    this.dias()
      .flatMap((d) => d.comidas)
      .sort((a, b) => `${b.fecha} ${b.hora ?? ''}`.localeCompare(`${a.fecha} ${a.hora ?? ''}`)),
  );

  /** Las comidas agrupadas por día, en el mismo orden. */
  protected readonly porDia = computed<DiaCopiar[]>(() => {
    const grupos: DiaCopiar[] = [];
    for (const c of this.comidas()) {
      const ultimo = grupos.at(-1);
      if (ultimo?.fecha === c.fecha) ultimo.comidas.push(c);
      else grupos.push({ fecha: c.fecha, titulo: this.tituloDia(c.fecha), comidas: [c] });
    }
    return grupos;
  });

  protected readonly resumen = computed(() => {
    const n = this.comidas().length;
    return `Últimos ${DIAS_COPIAR} días · ${n === 1 ? '1 comida' : `${n} comidas`}`;
  });

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    const hoy = hoyLocal();
    this.cargando.set(true);
    this.error.set(null);
    this.comidasService.historial(sumarDias(hoy, -(DIAS_COPIAR - 1)), hoy).subscribe({
      next: (dias) => {
        this.dias.set(dias);
        this.cargando.set(false);
      },
      error: (e: unknown) => {
        this.error.set(aApiError(e).detalle);
        this.cargando.set(false);
      },
    });
  }

  protected tipo(c: RegistroComidaResponse): string {
    return c.tipoComida ? ETIQUETAS_TIPO_COMIDA[c.tipoComida] : 'Comida';
  }

  protected icono(c: RegistroComidaResponse): string {
    return c.tipoComida ? this.iconos[c.tipoComida] : 'utensils';
  }

  protected kcal(c: RegistroComidaResponse): string {
    return formatearNumero(c.totales.kcal);
  }

  protected g(valor: number): string {
    return `${formatearNumero(valor)} g`;
  }

  protected nombres(c: RegistroComidaResponse): string {
    return c.alimentos.map((a) => a.nombre).join(', ');
  }

  /** Nombre accesible de la tarjeta: "Copiar Cena del 29 nov, 21:00: …, 530 kcal". */
  protected etiqueta(c: RegistroComidaResponse): string {
    const hora = c.hora ? `, ${c.hora.slice(0, 5)}` : '';
    return `Copiar ${this.tipo(c)} del ${formatearFecha(c.fecha, 'diaMes')}${hora}: ${this.nombres(c)}, ${this.kcal(c)} kcal`;
  }

  /** "Hoy", "Ayer" o "Jueves, 26 de noviembre". */
  private tituloDia(fecha: string): string {
    const hoy = hoyLocal();
    if (fecha === hoy) return 'Hoy';
    if (fecha === sumarDias(hoy, -1)) return 'Ayer';
    const larga = formatearFecha(fecha, 'larga');
    return larga.charAt(0).toUpperCase() + larga.slice(1);
  }
}
