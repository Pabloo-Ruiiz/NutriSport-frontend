import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';

import type { OrigenComida, RegistroComidaResponse } from '@core/models';
import { ETIQUETAS_ORIGEN_COMIDA, ETIQUETAS_TIPO_COMIDA } from '@core/models/etiquetas';
import { ComidasService } from '@core/services/comidas.service';
import { aApiError } from '@core/util/api-error';
import { desdeFechaApi, diasEntre, hoyLocal, sumarDias } from '@core/util/fechas';
import { formatearFecha, formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsSkeletonComponent } from '@shared/ui/feedback/skeleton.component';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import { NsDialogService } from '@shared/ui/overlay/dialog.service';
import { peticionDesdeRespuesta } from '../componentes/comida-util';
import {
  DetalleComidaComponent,
  type DetalleComidaData,
  type ResultadoDetalleComida,
} from '../componentes/detalle-comida.component';
import {
  DuplicarComidaDialogComponent,
  type DuplicarComidaData,
} from '../componentes/duplicar-comida-dialog.component';
import { MealCardComponent } from '../componentes/meal-card.component';
import { type Beneficio, EstadoHistorialComponent } from './estado-historial.component';
import { FiltrosSheetComponent } from './filtros-sheet.component';
import {
  DIAS_POR_TRAMO,
  type FiltrosHistorial,
  HistorialComidasStore,
  filtrosPorDefecto,
} from './historial-comidas.store';
import { ResumenPeriodoComponent } from './resumen-periodo.component';

/** Beneficios del seguimiento, en el estado vacío inicial. */
const BENEFICIOS: readonly Beneficio[] = [
  { icono: 'flame', titulo: 'Controla tu energía', texto: 'frente al objetivo de cada día.' },
  { icono: 'chart-column', titulo: 'Equilibra tus macros', texto: 'y detecta patrones semana a semana.' },
  { icono: 'trophy', titulo: 'Rinde más', texto: 'ajustando lo que comes a tus entrenamientos.' },
];

const DIA_NUMERO = new Intl.DateTimeFormat('es-ES', { day: 'numeric' });
const MES_CORTO = new Intl.DateTimeFormat('es-ES', { month: 'short' });
const DIA_SEMANA = new Intl.DateTimeFormat('es-ES', { weekday: 'short' });

/** Un filtro aplicado, como chip que se puede quitar. */
export interface FiltroActivo {
  clave: string;
  texto: string;
  quitar: (f: FiltrosHistorial) => FiltrosHistorial;
}

/**
 * Historial de comidas (/comidas, DESIGN.md §7.9 y «Comidas» en la identidad vigente): cabecera de
 * marca con el periodo, el botón «Filtros» (el mismo panel en ordenador y en móvil) y los filtros
 * aplicados como chips que se quitan uno a uno; resumen del periodo y comidas agrupadas por día con
 * su tarjeta `meal`. Desde cada tarjeta: ver el detalle, editar, duplicar en otra fecha o eliminar
 * (al momento, con "Deshacer" en el toast).
 *
 * Estados: cargando (skeletons con la forma de la lista), error (sin conexión o del servidor, con
 * "Volver a intentar"), vacío inicial (nunca ha registrado una comida), sin resultados (en las
 * fechas o filtros elegidos), "Cargar 30 días más" sin ocultar lo cargado y final del historial.
 */
@Component({
  selector: 'app-historial-comidas',
  imports: [
    EstadoHistorialComponent,
    LucideDynamicIcon,
    MealCardComponent,
    NgTemplateOutlet,
    NsButtonComponent,
    NsSkeletonComponent,
    ResumenPeriodoComponent,
    RouterLink,
  ],
  templateUrl: './historial-comidas.component.html',
  styleUrl: './historial-comidas.component.scss',
  providers: [HistorialComidasStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistorialComidasComponent {
  protected readonly store = inject(HistorialComidasStore);
  private readonly comidasService = inject(ComidasService);
  private readonly dialogos = inject(NsDialogService);
  private readonly toasts = inject(NsToastService);
  private readonly router = inject(Router);

  protected readonly diasPorTramo = DIAS_POR_TRAMO;
  protected readonly beneficios = BENEFICIOS;

  /** "Del 28 oct al 26 nov" (incluye lo cargado con "Cargar más"). */
  protected readonly periodo = computed(
    () =>
      `Del ${formatearFecha(this.store.desdeCargado(), 'diaMes')} al ${formatearFecha(this.store.filtros().hasta, 'diaMes')}`,
  );
  /**
   * Texto de la región role="status": al terminar de cargar (o al cambiar los filtros) dice cuántas
   * comidas se ven, para que un lector de pantalla sepa que la lista ha cambiado.
   */
  protected readonly anuncio = computed(() => {
    if (this.store.estado() !== 'listo') return '';
    const dias = this.store.diasVisibles();
    const comidas = dias.reduce((n, d) => n + d.comidas.length, 0);
    if (!comidas) return 'No hay comidas en estas fechas con estos filtros.';
    const textoComidas = comidas === 1 ? '1 comida' : `${comidas} comidas`;
    const textoDias = dias.length === 1 ? '1 día' : `${dias.length} días`;
    return `${textoComidas} en ${textoDias}. ${this.periodo()}.`;
  });
  /** Filtros aplicados (fechas distintas de las de por defecto, tipo y cada origen), como chips. */
  protected readonly filtrosActivos = computed<FiltroActivo[]>(() => {
    const f = this.store.filtros();
    const def = filtrosPorDefecto();
    const activos: FiltroActivo[] = [];
    if (f.desde !== def.desde || f.hasta !== def.hasta) {
      activos.push({
        clave: 'fechas',
        texto: `${formatearFecha(f.desde, 'diaMes')} – ${formatearFecha(f.hasta, 'diaMes')}`,
        quitar: (x) => ({ ...x, desde: def.desde, hasta: def.hasta }),
      });
    }
    if (f.tipo) {
      activos.push({ clave: 'tipo', texto: ETIQUETAS_TIPO_COMIDA[f.tipo], quitar: (x) => ({ ...x, tipo: null }) });
    }
    for (const o of f.origenes) {
      activos.push({
        clave: `origen-${o}`,
        texto: ETIQUETAS_ORIGEN_COMIDA[o as OrigenComida],
        quitar: (x) => ({ ...x, origenes: x.origenes.filter((y) => y !== o) }),
      });
    }
    return activos;
  });
  protected readonly numeroFiltros = computed(() => this.filtrosActivos().length);
  /** Estado vacío inicial: cargado, sin comidas y el usuario no ha registrado ninguna nunca. */
  protected readonly estadoInicial = computed(
    () => this.store.estado() === 'listo' && !this.store.diasVisibles().length && !!this.store.sinHistorial(),
  );
  /** Días del periodo cargado (para "6 de 30 días"). */
  protected readonly diasPeriodo = computed(() => diasEntre(this.store.desdeCargado(), this.store.filtros().hasta) + 1);
  /** Texto del estado sin resultados: el periodo y qué se puede hacer. */
  protected readonly textoSinResultados = computed(() =>
    this.numeroFiltros()
      ? `${this.periodo()}, con los filtros aplicados. Cambia las fechas, quita algún filtro o registra una comida nueva.`
      : `${this.periodo()}. Cambia las fechas, busca en días anteriores o registra una comida nueva.`,
  );
  /** Día más antiguo con comidas que se ve (para el mensaje de final del historial). */
  protected readonly masAntiguo = computed(() => this.store.diasVisibles().at(-1)?.fecha ?? null);

  constructor() {
    this.store.cargar();
  }

  protected kcal(valor: number): string {
    return formatearNumero(valor);
  }

  protected n(valor: number): string {
    return formatearNumero(valor);
  }

  /** Piezas de la fecha para el sello del día: "28", "nov", "sáb". */
  protected sello(fecha: string): { dia: string; mes: string; semana: string } {
    const d = desdeFechaApi(fecha);
    return {
      dia: DIA_NUMERO.format(d),
      mes: MES_CORTO.format(d).replace('.', ''),
      semana: DIA_SEMANA.format(d).replace('.', ''),
    };
  }

  /**
   * Cabecera del día en dos partes: "Hoy · sábado" y ", 28 de noviembre". En móvil la segunda
   * queda solo para lectores de pantalla (el sello ya muestra la fecha).
   */
  protected partesDia(fecha: string): { principal: string; resto: string } {
    const texto = this.cabeceraDia(fecha);
    const coma = texto.indexOf(', ');
    return coma < 0 ? { principal: texto, resto: '' } : { principal: texto.slice(0, coma), resto: texto.slice(coma) };
  }

  protected esHoy(fecha: string): boolean {
    return fecha === hoyLocal();
  }

  protected fechaLarga(fecha: string): string {
    return formatearFecha(fecha, 'larga');
  }

  protected quitarFiltro(filtro: FiltroActivo): void {
    this.store.aplicarFiltros(filtro.quitar(this.store.filtros()));
  }

  /** "Limpiar filtros": vuelve a los últimos 30 días, sin tipo ni origen. */
  protected limpiarFiltros(): void {
    this.store.aplicarFiltros(filtrosPorDefecto());
  }

  /** "Hoy · jueves, 26 de noviembre". */
  protected cabeceraDia(fecha: string): string {
    const hoy = hoyLocal();
    const larga = formatearFecha(fecha, 'larga');
    if (fecha === hoy) return `Hoy · ${larga}`;
    if (fecha === sumarDias(hoy, -1)) return `Ayer · ${larga}`;
    if (fecha === sumarDias(hoy, 1)) return `Mañana · ${larga}`;
    return larga;
  }

  protected abrirFiltros(): void {
    const ref = this.dialogos.open<FiltrosSheetComponent, FiltrosHistorial, FiltrosHistorial>(FiltrosSheetComponent, {
      titulo: 'Filtros',
      // Ancho en ordenador para las dos columnas del panel; en móvil, bottom sheet.
      size: 'lg',
      data: this.store.filtros(),
    });
    ref.closed.subscribe((filtros) => {
      if (filtros) this.store.aplicarFiltros(filtros);
    });
  }

  protected cargarMas(): void {
    this.store.cargarMas().subscribe({
      error: (e: unknown) => this.toasts.error('No hemos podido cargar más días', aApiError(e).detalle),
    });
  }

  protected ver(comida: RegistroComidaResponse): void {
    const ref = this.dialogos.open<DetalleComidaComponent, ResultadoDetalleComida, DetalleComidaData>(
      DetalleComidaComponent,
      { titulo: 'Detalle de la comida', size: 'lg', data: { comida } },
    );
    ref.closed.subscribe((resultado) => {
      if (resultado?.accion === 'editar') this.editar(resultado.comida);
      else if (resultado?.accion === 'duplicar') this.duplicar(resultado.comida);
    });
  }

  protected editar(comida: RegistroComidaResponse): void {
    void this.router.navigate(['/comidas', comida.id, 'editar']);
  }

  protected duplicar(comida: RegistroComidaResponse): void {
    const ref = this.dialogos.open<DuplicarComidaDialogComponent, RegistroComidaResponse, DuplicarComidaData>(
      DuplicarComidaDialogComponent,
      { titulo: 'Duplicar comida', size: 'md', data: { comida } },
    );
    ref.closed.subscribe((nueva) => {
      if (!nueva) return;
      this.store.insertar(nueva);
      this.toasts.exito('Comida duplicada', this.cabeceraDia(nueva.fecha));
    });
  }

  /** Quita la tarjeta al momento y la borra; si falla, vuelve a ponerla. */
  protected eliminar(comida: RegistroComidaResponse): void {
    this.store.quitar(comida.id);
    this.comidasService.eliminar(comida.id).subscribe({
      next: () => this.avisarEliminada(comida),
      error: (e: unknown) => {
        const error = aApiError(e);
        // Ya no existía: el resultado es el mismo.
        if (error.status === 404) return;
        this.store.insertar(comida);
        this.toasts.error('No hemos podido eliminar la comida', error.detalle);
      },
    });
  }

  private avisarEliminada(comida: RegistroComidaResponse): void {
    const recuperada = peticionDesdeRespuesta(comida);
    this.toasts.exito(
      'Comida eliminada',
      undefined,
      recuperada ? { texto: 'Deshacer', ejecutar: () => this.deshacer(comida) } : undefined,
    );
  }

  /** "Deshacer": la vuelve a registrar (POST /comidas) con sus alimentos, fecha, hora, tipo y notas. */
  private deshacer(comida: RegistroComidaResponse): void {
    const recuperada = peticionDesdeRespuesta(comida);
    if (!recuperada) return;
    this.comidasService.registrar(recuperada.peticion).subscribe({
      next: (nueva) => {
        this.store.insertar(nueva);
        const { omitidos } = recuperada;
        if (omitidos.length) {
          this.toasts.mostrar({
            tipo: 'warning',
            titulo: 'Comida recuperada en parte',
            mensaje: `No se han podido recuperar: ${omitidos.join(', ')}.`,
          });
        } else {
          this.toasts.exito('Comida recuperada');
        }
      },
      error: (e: unknown) => this.toasts.error('No hemos podido recuperar la comida', aApiError(e).detalle),
    });
  }
}
