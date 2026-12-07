import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, Injectable, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { LucideDynamicIcon } from '@lucide/angular';
import {
  Subject,
  catchError,
  combineLatest,
  debounceTime,
  firstValueFrom,
  map,
  of,
  startWith,
  switchMap,
  tap,
} from 'rxjs';

import type { BusquedaRecetasResponse, RecetaResponse, RecetaResumenResponse, TipoComida } from '@core/models';
import { ETIQUETAS_ESTADO_NUTRICIONAL, ETIQUETAS_TIPO_COMIDA, ORDEN_TIPOS_COMIDA } from '@core/models/etiquetas';
import { AdminRecetasService } from '@core/services/admin/admin-recetas.service';
import { type FiltrosRecetas, type OrigenFiltroReceta, RecetasService } from '@core/services/recetas.service';
import { aApiError } from '@core/util/api-error';
import { claveReceta } from '@features/recetas/recetas-url';
import { EtiquetaPipe } from '@shared/pipes/etiqueta.pipe';
import { formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsSourcesNoteComponent } from '@shared/ui/data/sources-note.component';
import { NsSpinnerComponent } from '@shared/ui/feedback/spinner.component';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import type { NsOpcion } from '@shared/ui/form/control-valor';
import { NsFormFieldComponent } from '@shared/ui/form/form-field.component';
import { NsSegmentedComponent } from '@shared/ui/form/segmented.component';
import { NsSelectComponent } from '@shared/ui/form/select.component';
import { NsPaginatorComponent } from '@shared/ui/nav/paginator.component';
import { NsConfirmService } from '@shared/ui/overlay/confirm.service';
import { NsDialogService } from '@shared/ui/overlay/dialog.service';
import { NsDrawerComponent } from '@shared/ui/overlay/drawer.component';
import {
  type PublicacionRecetaData,
  PublicacionRecetaDialogComponent,
  type PublicacionRecetaResultado,
} from './publicacion-receta-dialog.component';
import { RecetaAdminFormComponent } from './receta-admin-form.component';
import {
  type AccionPublicacion,
  type EstadoPublicacion,
  type FilaRecetaAdmin,
  type FiltrosRecetasAdmin,
  SIN_FILTROS_RECETAS,
  accionPublicacion,
  contarFiltrosRecetas,
  filaDesdeResumen,
  filaDesdeSesion,
} from './recetas-admin';
import { FormsModule } from '@angular/forms';

const DEBOUNCE_BUSQUEDA_MS = 300;
const TAMANO_PAGINA = 20;

/** Receta creada o editada por el administrador en esta sesión. */
export interface RecetaSesion {
  receta: RecetaResponse;
  accion: 'creada' | 'editada';
  /** Último estado de publicación enviado; null = desconocido (la API no lo devuelve). */
  publicada: boolean | null;
}

/**
 * Recetas creadas o editadas en esta sesión. GET /recetas no devuelve las propias públicas sin
 * publicar (Annex B), así que esta lista es la única forma de llegar a ellas para publicarlas.
 * Es de la aplicación (no del componente) para que no se pierda al cambiar de pestaña.
 */
@Injectable({ providedIn: 'root' })
export class RecetasSesionAdmin {
  private readonly lista = signal<RecetaSesion[]>([]);
  readonly recetas = this.lista.asReadonly();

  guardar(receta: RecetaResponse, accion: RecetaSesion['accion']): void {
    this.lista.update((l) => {
      const anterior = l.find((r) => r.receta.id === receta.id);
      const entrada: RecetaSesion = {
        receta,
        accion: anterior?.accion === 'creada' ? 'creada' : accion,
        publicada: accion === 'creada' ? false : (anterior?.publicada ?? null),
      };
      return [entrada, ...l.filter((r) => r.receta.id !== receta.id)];
    });
  }

  marcarPublicacion(receta: RecetaResponse, publicada: boolean | null): void {
    this.lista.update((l) =>
      l.map((r) => (r.receta.id === receta.id ? { ...r, receta, publicada: publicada ?? r.publicada } : r)),
    );
  }

  quitar(id: string): void {
    this.lista.update((l) => l.filter((r) => r.receta.id !== id));
  }
}

/**
 * Recetas del catálogo (/admin/catalogo/recetas, docs/api/admin.md §6).
 *
 * Limitación de la API (Annex B): no hay listado de administración ni campo `publicada`. La tabla
 * busca con GET /recetas (origen todas: publicadas, propias y TheMealDB, importadas o no) y la
 * lista "Creadas en esta sesión" da acceso a las recién creadas o editadas, que pueden no salir en
 * la búsqueda hasta publicarlas. Al crear una receta se abre directamente su publicación.
 *
 * Acciones: Editar y Eliminar (solo propias; 409 RECETA_PLANIFICADA → despublicarla) y la acción de
 * publicación concreta según el estado que se puede saber (FilaRecetaAdmin): «Despublicar» las que
 * salen en la búsqueda, «Publicar» las de la sesión sin publicar, «Importar» las de TheMealDB sin id.
 * Búsqueda, panel «Filtros» (origen, categoría y franja) y paginación. Tabla desde 960 px de ancho;
 * tarjetas por debajo.
 */
@Component({
  selector: 'app-recetas-admin',
  imports: [
    EtiquetaPipe,
    FormsModule,
    LucideDynamicIcon,
    NgTemplateOutlet,
    NsAlertComponent,
    NsButtonComponent,
    NsDrawerComponent,
    NsFormFieldComponent,
    NsPaginatorComponent,
    NsSegmentedComponent,
    NsSelectComponent,
    NsSourcesNoteComponent,
    NsSpinnerComponent,
    RecetaAdminFormComponent,
  ],
  templateUrl: './recetas-admin.component.html',
  styleUrls: ['./recetas-admin-cabecera.scss', './recetas-admin.component.scss'],
  host: { class: 'ns-ventana-alimento' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecetasAdminComponent {
  private readonly recetasService = inject(RecetasService);
  private readonly adminRecetas = inject(AdminRecetasService);
  private readonly dialogos = inject(NsDialogService);
  private readonly confirmacion = inject(NsConfirmService);
  private readonly toasts = inject(NsToastService);
  protected readonly sesion = inject(RecetasSesionAdmin);

  // ---- Búsqueda
  protected readonly texto = signal('');
  private readonly q = signal('');
  protected readonly page = signal(0);
  private readonly escritura = new Subject<string>();
  private readonly recargas = new Subject<void>();

  // ---- Filtros (panel «Filtros»)
  protected readonly filtros = signal<FiltrosRecetasAdmin>(SIN_FILTROS_RECETAS);
  protected readonly borrador = signal<FiltrosRecetasAdmin>(SIN_FILTROS_RECETAS);
  protected readonly panelFiltros = signal(false);
  protected readonly numeroFiltros = computed(() => contarFiltrosRecetas(this.filtros()));
  protected readonly numeroBorrador = computed(() => contarFiltrosRecetas(this.borrador()));
  protected readonly hayFiltros = computed(() => !!this.q() || this.numeroFiltros() > 0);
  protected readonly categoriasReceta = toSignal(this.recetasService.categorias().pipe(catchError(() => of([]))), {
    initialValue: [],
  });
  protected readonly opcionesOrigen: NsOpcion<OrigenFiltroReceta>[] = [
    { valor: 'todas', etiqueta: 'Todas' },
    { valor: 'propia', etiqueta: 'NutriSport', icono: 'badge-check' },
    { valor: 'themealdb', etiqueta: 'TheMealDB', icono: 'database' },
  ];
  protected readonly opcionesCategoria = computed<NsOpcion<string | null>[]>(() => [
    { valor: null, etiqueta: 'Todas las categorías' },
    ...this.categoriasReceta().map((c) => ({ valor: c.id, etiqueta: c.nombre })),
  ]);
  protected readonly opcionesFranja: NsOpcion<TipoComida | null>[] = [
    { valor: null, etiqueta: 'Cualquier comida' },
    ...ORDEN_TIPOS_COMIDA.map((t) => ({ valor: t, etiqueta: ETIQUETAS_TIPO_COMIDA[t] })),
  ];
  /** Un chip por filtro aplicado, para quitarlo. */
  protected readonly chips = computed(() => {
    const f = this.filtros();
    const chips: { clave: keyof FiltrosRecetasAdmin; etiqueta: string }[] = [];
    if (f.origen !== 'todas')
      chips.push({ clave: 'origen', etiqueta: f.origen === 'propia' ? 'NutriSport' : 'TheMealDB' });
    if (f.categoria) {
      const c = this.categoriasReceta().find((x) => x.id === f.categoria);
      chips.push({ clave: 'categoria', etiqueta: c?.nombre ?? 'Categoría' });
    }
    if (f.franja) chips.push({ clave: 'franja', etiqueta: ETIQUETAS_TIPO_COMIDA[f.franja] });
    return chips;
  });

  protected readonly resultado = signal<BusquedaRecetasResponse | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly origenes = computed(() => this.filas().map((r) => r.origen));
  /** Filas de la tabla con su estado de publicación. */
  protected readonly filasVista = computed(() => this.filas().map((r) => filaDesdeResumen(r, this.clave(r))));
  protected readonly filasSesion = computed(() =>
    this.sesion.recetas().map((s) => filaDesdeSesion(s.receta, s.accion, s.publicada)),
  );
  protected readonly cargaInicial = computed(() => this.cargando() && !this.resultado());
  protected readonly porImportar = computed(() => this.resultado()?.themealdb.length ?? 0);
  protected readonly esqueletos = [1, 2, 3, 4, 5];
  protected readonly filas = computed<RecetaResumenResponse[]>(() => {
    const r = this.resultado();
    if (!r) return [];
    return r.catalogo.page === 0 ? [...r.catalogo.content, ...r.themealdb] : r.catalogo.content;
  });
  protected readonly total = computed(() => {
    const n = this.resultado()?.catalogo.totalElements ?? 0;
    return n === 1 ? '1 receta en el catálogo' : `${formatearNumero(n, 0)} recetas en el catálogo`;
  });
  protected readonly clave = claveReceta;

  // ---- Drawer
  protected readonly drawerAbierto = signal(false);
  /** null = crear; un id = editar. */
  protected readonly editando = signal<string | null>(null);
  protected readonly formulario = viewChild(RecetaAdminFormComponent);

  /** Clave (claveReceta o id) de la fila con una acción en curso. */
  protected readonly ocupada = signal<string | null>(null);

  constructor() {
    combineLatest([
      toObservable(this.q),
      toObservable(this.page),
      toObservable(this.filtros),
      this.recargas.pipe(startWith(undefined)),
    ])
      .pipe(
        tap(() => {
          this.cargando.set(true);
          this.error.set(null);
        }),
        switchMap(([q, page, f]) =>
          this.recetasService.buscar(this.consulta(q, page, f)).pipe(
            catchError((e: unknown) => {
              this.error.set(aApiError(e).detalle);
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((resultado) => {
        if (resultado) this.resultado.set(resultado);
        this.cargando.set(false);
      });

    this.escritura
      .pipe(
        debounceTime(DEBOUNCE_BUSQUEDA_MS),
        map((t) => t.trim()),
        takeUntilDestroyed(),
      )
      .subscribe((q) => {
        if (q === this.q()) return;
        this.page.set(0);
        this.q.set(q);
      });
  }

  protected alEscribir(evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.texto.set(valor);
    this.escritura.next(valor);
  }

  /** Solo los filtros con valor (como espera GET /recetas). */
  private consulta(q: string, page: number, f: FiltrosRecetasAdmin): FiltrosRecetas {
    return {
      q,
      origen: f.origen,
      page,
      size: TAMANO_PAGINA,
      ...(f.categoria ? { categoria: f.categoria } : {}),
      ...(f.franja ? { franja: f.franja } : {}),
    };
  }

  protected borrarBusqueda(): void {
    this.texto.set('');
    this.page.set(0);
    this.q.set('');
  }

  protected abrirFiltros(): void {
    this.borrador.set(this.filtros());
    this.panelFiltros.set(true);
  }

  protected cambiarBorrador<K extends keyof FiltrosRecetasAdmin>(clave: K, valor: FiltrosRecetasAdmin[K]): void {
    this.borrador.update((b) => ({ ...b, [clave]: valor }));
  }

  protected aplicarFiltros(): void {
    this.panelFiltros.set(false);
    this.page.set(0);
    this.filtros.set(this.borrador());
  }

  protected limpiarPanel(): void {
    this.borrador.set(SIN_FILTROS_RECETAS);
    this.aplicarFiltros();
  }

  protected quitarFiltro(clave: keyof FiltrosRecetasAdmin): void {
    this.page.set(0);
    this.filtros.update((f) => ({ ...f, [clave]: SIN_FILTROS_RECETAS[clave] }));
  }

  protected limpiarFiltros(): void {
    this.texto.set('');
    this.q.set('');
    this.page.set(0);
    this.filtros.set(SIN_FILTROS_RECETAS);
  }

  // ---- Presentación de las filas

  protected accionFila(fila: FilaRecetaAdmin): AccionPublicacion {
    return accionPublicacion(fila.publicacion);
  }

  protected subtitulo(fila: FilaRecetaAdmin): string {
    return [fila.categoria, fila.area].filter(Boolean).join(' · ') || 'Sin categoría';
  }

  protected textoCalculo(estado: string | null): string {
    return estado === 'COMPLETO' || estado === 'APROXIMADO' || estado === 'INCOMPLETO'
      ? ETIQUETAS_ESTADO_NUTRICIONAL[estado]
      : 'Sin calcular';
  }

  protected iconoCalculo(estado: string | null): string {
    return estado === 'COMPLETO'
      ? 'circle-check'
      : estado === 'APROXIMADO'
        ? 'gauge'
        : estado === 'INCOMPLETO'
          ? 'triangle-exclamation-point'
          : 'circle-dot';
  }

  protected textoPublicacion(estado: EstadoPublicacion): string {
    return {
      publicada: 'Publicada',
      'sin-publicar': 'Sin publicar',
      'sin-importar': 'Sin importar',
      desconocido: 'Sin confirmar',
    }[estado];
  }

  protected iconoPublicacion(estado: EstadoPublicacion): string {
    return { publicada: 'eye', 'sin-publicar': 'eye-off', 'sin-importar': 'cloud-off', desconocido: 'circle-dot' }[
      estado
    ];
  }

  protected textoAccion(accion: AccionPublicacion): string {
    return { publicar: 'Publicar', despublicar: 'Despublicar', importar: 'Importar', gestionar: 'Publicación' }[accion];
  }

  protected iconoAccion(accion: AccionPublicacion): string {
    return { publicar: 'eye', despublicar: 'eye-off', importar: 'download', gestionar: 'settings' }[accion];
  }

  /** Botón de publicación de una fila: importa si hace falta y abre el diálogo con la acción concreta. */
  protected async publicarFila(fila: FilaRecetaAdmin): Promise<void> {
    if (fila.resumen) {
      await this.publicar(fila.resumen);
      return;
    }
    if (fila.id) this.abrirPublicacion({ id: fila.id, nombre: fila.nombre }, false, this.accionFila(fila));
  }

  protected irAPagina(page: number): void {
    this.page.set(page);
  }

  protected reintentar(): void {
    this.recargas.next();
  }

  // ---- Crear y editar

  protected crear(): void {
    this.editando.set(null);
    this.drawerAbierto.set(true);
  }

  protected editar(id: string): void {
    this.editando.set(id);
    this.drawerAbierto.set(true);
  }

  protected alGuardar(receta: RecetaResponse): void {
    const creada = !this.editando();
    this.drawerAbierto.set(false);
    this.sesion.guardar(receta, creada ? 'creada' : 'editada');
    this.recargas.next();
    if (creada) {
      this.toasts.exito('Receta creada sin publicar', receta.nombre);
      this.abrirPublicacion(receta, true);
    } else {
      this.toasts.exito('Receta guardada', receta.nombre);
    }
  }

  // ---- Publicación

  /** Desde la tabla: las de TheMealDB sin importar se importan antes (necesitan id propio). */
  protected async publicar(fila: RecetaResumenResponse): Promise<void> {
    if (this.ocupada()) return;
    this.ocupada.set(this.clave(fila));
    try {
      const id = await firstValueFrom(this.recetasService.abrir(fila));
      // En la búsqueda con id = publicada; sin id (TheMealDB sin importar) = se importa para publicarla.
      this.abrirPublicacion({ id, nombre: fila.nombre }, false, fila.id ? 'despublicar' : 'publicar');
    } catch (e) {
      this.toasts.error('No se ha podido importar la receta', aApiError(e).detalle);
    } finally {
      this.ocupada.set(null);
    }
  }

  protected abrirPublicacion(
    receta: Pick<RecetaResponse, 'id' | 'nombre'>,
    recienCreada = false,
    accion: AccionPublicacion | null = null,
  ): void {
    const concreta = accion === 'despublicar' ? 'despublicar' : accion === 'publicar' ? 'publicar' : null;
    const data: PublicacionRecetaData = concreta
      ? { receta, recienCreada, accion: concreta }
      : { receta, recienCreada };
    const titulo =
      concreta === 'despublicar'
        ? 'Despublicar receta'
        : concreta === 'publicar' || recienCreada
          ? 'Publicar receta'
          : 'Publicación de la receta';
    this.dialogos
      .open<PublicacionRecetaDialogComponent, PublicacionRecetaResultado, PublicacionRecetaData>(
        PublicacionRecetaDialogComponent,
        { titulo, size: 'md', data },
      )
      .closed.subscribe((resultado) => {
        if (!resultado) return;
        const { receta: actualizada, publicada } = resultado;
        this.sesion.marcarPublicacion(actualizada, publicada);
        this.toasts.exito(
          publicada === true ? 'Receta publicada' : publicada === false ? 'Receta despublicada' : 'Receta actualizada',
          actualizada.nombre,
        );
        this.recargas.next();
      });
  }

  // ---- Eliminar

  protected async eliminar(receta: Pick<RecetaResponse, 'id' | 'nombre'>): Promise<void> {
    const confirmado = await this.confirmacion.confirmar({
      titulo: `¿Eliminar «${receta.nombre}»?`,
      mensaje: 'Se borra del catálogo junto con sus ingredientes.',
      consecuencias: ['Deja de ser favorita de quien la tuviera.', 'Esta acción no se puede deshacer.'],
      textoConfirmar: 'Eliminar receta',
      peligro: true,
    });
    if (!confirmado || this.ocupada()) return;
    this.ocupada.set(receta.id);
    try {
      await firstValueFrom(this.adminRecetas.eliminar(receta.id));
      this.sesion.quitar(receta.id);
      this.toasts.exito('Receta eliminada', receta.nombre);
      this.recargas.next();
    } catch (e) {
      const error = aApiError(e);
      if (error.codigo === 'RECETA_PLANIFICADA') {
        this.toasts.error('No se puede eliminar', 'Está en algún menú: despublícala.', {
          texto: 'Despublicar',
          ejecutar: () => this.abrirPublicacion(receta, false, 'despublicar'),
        });
      } else {
        this.toasts.error('No se ha podido eliminar la receta', error.detalle);
      }
    } finally {
      this.ocupada.set(null);
    }
  }
}
