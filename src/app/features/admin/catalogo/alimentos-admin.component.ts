import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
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

import { LayoutService } from '@core/layout/layout.service';
import type { AlimentoResponse, Pagina, ResultadoImportacion } from '@core/models';
import { AdminCatalogoService, FiltroAlimentosAdmin } from '@core/services/admin/admin-catalogo.service';
import { aApiError } from '@core/util/api-error';
import { AlimentoFormComponent } from '@features/alimentos/alimento-form.component';
import { formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsSourcesNoteComponent } from '@shared/ui/data/sources-note.component';
import { NsSkeletonComponent } from '@shared/ui/feedback/skeleton.component';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import { NsPaginatorComponent } from '@shared/ui/nav/paginator.component';
import { NsConfirmService } from '@shared/ui/overlay/confirm.service';
import { NsDialogService } from '@shared/ui/overlay/dialog.service';
import { NsDrawerComponent } from '@shared/ui/overlay/drawer.component';
import {
  type AccionFicha,
  type AlimentoFichaData,
  AlimentoFichaDialogComponent,
} from './alimento-ficha-dialog.component';
import { type FiltrosAlimentos, SIN_FILTROS, chipsFiltros, contarFiltros } from './alimentos-admin';
import {
  TAMANOS_PAGINA_CATALOGO,
  TAMANO_CATALOGO_POR_DEFECTO,
  leerBooleano,
  leerFuente,
  leerOrdenCatalogo,
  leerPaginaCatalogo,
  leerTamanoCatalogo,
  leerVisibilidad,
} from './catalogo-admin';
import { FiltrosAlimentosComponent } from './componentes/filtros-alimentos.component';
import { IdentidadAlimentoComponent } from './componentes/identidad-alimento.component';
import { TablaAlimentosComponent } from './componentes/tabla-alimentos.component';
import { TarjetaAlimentoComponent } from './componentes/tarjeta-alimento.component';
import { ImportarCsvComponent } from './importar-csv.component';
import { RevisionAlergenosData, RevisionAlergenosDialogComponent } from './revision-alergenos-dialog.component';

/** Espera tras la última tecla antes de buscar. */
const DEBOUNCE_BUSQUEDA_MS = 300;

/** null quita el parámetro de la URL; los booleanos van como "true"/"false". */
type CambiosUrl = Record<string, string | number | boolean | null>;

/**
 * Alimentos del catálogo (/admin/catalogo/alimentos): todos, también los privados de usuarios y los
 * desactivados. Búsqueda, filtros, orden y página viven en la URL; "Pendientes de revisar" es
 * revisados=false.
 *
 * - Cabecera con el total y las acciones (Pendientes de revisar, Importar CSV, Nuevo alimento).
 * - Barra: buscador y un único botón «Filtros» con el número de filtros activos, que abre un panel
 *   de marca (Origen, Alérgenos, Estado, Visibilidad) con «Limpiar filtros» a la izquierda y
 *   «Aplicar filtros» a la derecha; debajo, un chip por filtro activo para quitarlo.
 * - Desde 1280 px, tabla (TablaAlimentosComponent); por debajo, tarjetas (TarjetaAlimentoComponent).
 * - Ver la ficha (AlimentoFichaDialogComponent), crear y editar en un drawer con
 *   AlimentoFormComponent en modo admin, revisar alérgenos (RevisionAlergenosDialogComponent) y
 *   eliminar con confirmación (si ya se usó en comidas, el backend solo lo desactiva).
 */
@Component({
  selector: 'app-alimentos-admin',
  imports: [
    LucideDynamicIcon,
    AlimentoFormComponent,
    FiltrosAlimentosComponent,
    IdentidadAlimentoComponent,
    NsButtonComponent,
    NsDrawerComponent,
    NsPaginatorComponent,
    NsSkeletonComponent,
    NsSourcesNoteComponent,
    TablaAlimentosComponent,
    TarjetaAlimentoComponent,
  ],
  templateUrl: './alimentos-admin.component.html',
  styleUrl: './alimentos-admin.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlimentosAdminComponent {
  private readonly catalogo = inject(AdminCatalogoService);
  private readonly router = inject(Router);
  private readonly confirmacion = inject(NsConfirmService);
  private readonly dialogos = inject(NsDialogService);
  private readonly toasts = inject(NsToastService);
  private readonly injector = inject(Injector);
  /**
   * Tabla desde 1280 px, donde caben sus siete columnas sin scroll horizontal (con la barra lateral
   * de 248 px); tarjetas por debajo (dos columnas en tableta y portátil pequeño, una en móvil).
   */
  protected readonly enTabla = inject(LayoutService).esXl;

  // ---- Query params
  readonly q = input<string>();
  readonly fuente = input<string>();
  readonly revisados = input<string>();
  readonly visibilidad = input<string>();
  readonly activo = input<string>();
  readonly page = input<string>();
  readonly size = input<string>();
  readonly sort = input<string>();

  protected readonly filtro = computed<FiltroAlimentosAdmin>(() => ({
    q: this.q()?.trim() || null,
    fuente: leerFuente(this.fuente()),
    revisados: leerBooleano(this.revisados()),
    visibilidad: leerVisibilidad(this.visibilidad()),
    activo: leerBooleano(this.activo()),
    page: leerPaginaCatalogo(this.page()),
    size: leerTamanoCatalogo(this.size()),
    sort: leerOrdenCatalogo(this.sort()),
  }));
  protected readonly orden = computed(() => this.filtro().sort as string | null);
  protected readonly soloPendientes = computed(() => this.filtro().revisados === false);
  /** Los filtros del panel aplicados (de la URL). */
  protected readonly filtrosAplicados = computed<FiltrosAlimentos>(() => {
    const f = this.filtro();
    return {
      fuente: f.fuente ?? null,
      revisados: f.revisados ?? null,
      visibilidad: f.visibilidad ?? null,
      activo: f.activo ?? null,
    };
  });
  protected readonly numeroFiltros = computed(() => contarFiltros(this.filtrosAplicados()));
  protected readonly chips = computed(() => chipsFiltros(this.filtrosAplicados()));
  protected readonly hayFiltros = computed(() => !!this.filtro().q || this.numeroFiltros() > 0);

  // ---- Datos
  protected readonly pagina = signal<Pagina<AlimentoResponse> | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  private readonly recargas = new Subject<void>();
  protected readonly filas = computed(() => this.pagina()?.content ?? []);
  protected readonly fuentes = computed(() => this.filas().map((a) => a.fuente));
  protected readonly total = computed(() => {
    const n = this.pagina()?.totalElements ?? 0;
    return n === 1 ? '1 alimento' : `${formatearNumero(n, 0)} alimentos`;
  });
  /** Primera carga (sin datos que enseñar todavía). */
  protected readonly cargaInicial = computed(() => this.cargando() && !this.pagina());
  protected readonly sinResultados = computed(() => !this.cargando() && !!this.pagina() && this.filas().length === 0);
  protected readonly tamanos = TAMANOS_PAGINA_CATALOGO;
  protected readonly esqueletos = [1, 2, 3, 4];

  // ---- Búsqueda
  protected readonly texto = linkedSignal(() => this.q() ?? '');
  private readonly escritura = new Subject<string>();

  // ---- Panel de filtros
  protected readonly panelFiltros = signal(false);
  /** Lo elegido en el panel, sin aplicar. */
  protected readonly borrador = signal<FiltrosAlimentos>(SIN_FILTROS);
  protected readonly numeroBorrador = computed(() => contarFiltros(this.borrador()));

  // ---- Drawer de crear/editar
  protected readonly drawerAbierto = signal(false);
  /** null = crear; un alimento = editar. */
  protected readonly editando = signal<AlimentoResponse | null>(null);
  protected readonly formulario = viewChild(AlimentoFormComponent);
  private readonly tabla = viewChild(TablaAlimentosComponent);
  private readonly lista = viewChild<ElementRef<HTMLElement>>('lista');
  /** Tras la próxima carga, el foco va a la lista (la fila que lo tenía ya no existe o está deshabilitada). */
  private enfocarTrasCarga = false;
  protected readonly eliminando = signal<string | null>(null);

  constructor() {
    combineLatest([toObservable(this.filtro), this.recargas.pipe(startWith(undefined))])
      .pipe(
        tap(() => {
          this.cargando.set(true);
          this.error.set(null);
        }),
        switchMap(([filtro]) =>
          this.catalogo.alimentos(filtro).pipe(
            catchError((e: unknown) => {
              this.error.set(aApiError(e).detalle);
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((pagina) => {
        this.pagina.set(pagina);
        this.cargando.set(false);
        if (this.enfocarTrasCarga) {
          this.enfocarTrasCarga = false;
          afterNextRender(() => this.enfocarLista(), { injector: this.injector });
        }
      });

    this.escritura
      .pipe(
        debounceTime(DEBOUNCE_BUSQUEDA_MS),
        map((texto) => texto.trim()),
        takeUntilDestroyed(),
      )
      .subscribe((q) => {
        if (q !== (this.filtro().q ?? '')) this.navegar({ q: q || null, page: null }, true);
      });
  }

  protected alEscribir(evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.texto.set(valor);
    this.escritura.next(valor);
  }

  protected borrarBusqueda(): void {
    this.texto.set('');
    this.navegar({ q: null, page: null }, true);
  }

  /** Alterna la cola "Pendientes de revisar" (revisados=false). */
  protected alternarPendientes(): void {
    this.navegar({ revisados: this.soloPendientes() ? null : false, page: null });
  }

  // ---- Filtros

  protected abrirFiltros(): void {
    this.borrador.set(this.filtrosAplicados());
    this.panelFiltros.set(true);
  }

  protected aplicarFiltros(): void {
    this.panelFiltros.set(false);
    this.navegar({ ...this.borrador(), page: null });
  }

  /** «Limpiar filtros» del panel: quita los cuatro y cierra. */
  protected limpiarPanel(): void {
    this.borrador.set(SIN_FILTROS);
    this.panelFiltros.set(false);
    this.navegar({ ...SIN_FILTROS, page: null });
  }

  protected quitarFiltro(clave: keyof FiltrosAlimentos): void {
    this.navegar({ [clave]: null, page: null });
  }

  /** Quita la búsqueda y todos los filtros. */
  protected limpiarFiltros(): void {
    this.texto.set('');
    this.navegar({ q: null, ...SIN_FILTROS, page: null });
  }

  protected reintentar(): void {
    this.recargas.next();
  }

  protected ordenar(sort: string | null): void {
    this.navegar({ sort, page: null });
  }

  protected irAPagina(page: number): void {
    this.navegar({ page: page || null });
  }

  protected cambiarTamano(size: number | null): void {
    this.navegar({ size: size === null || size === TAMANO_CATALOGO_POR_DEFECTO ? null : size, page: null });
  }

  // ---- Acciones

  protected crear(): void {
    this.editando.set(null);
    this.drawerAbierto.set(true);
  }

  protected editar(alimento: AlimentoResponse): void {
    this.editando.set(alimento);
    this.drawerAbierto.set(true);
  }

  protected ver(alimento: AlimentoResponse): void {
    this.dialogos
      .open<AlimentoFichaDialogComponent, AccionFicha, AlimentoFichaData>(AlimentoFichaDialogComponent, {
        titulo: 'Ficha del alimento',
        size: 'xl',
        data: { alimento },
      })
      .closed.subscribe((accion) => {
        if (accion === 'editar') this.editar(alimento);
        else if (accion === 'revisar') this.revisar(alimento);
      });
  }

  protected alGuardar(alimento: AlimentoResponse): void {
    const creado = !this.editando();
    this.drawerAbierto.set(false);
    this.toasts.exito(creado ? 'Alimento creado' : 'Alimento guardado', alimento.nombre);
    if (creado) this.recargas.next();
    else this.reemplazar(alimento);
  }

  protected importarCsv(): void {
    this.dialogos
      .open<ImportarCsvComponent, ResultadoImportacion>(ImportarCsvComponent, {
        titulo: 'Importar alimentos desde CSV',
        size: 'lg',
      })
      .closed.subscribe((resultado) => {
        if (resultado && resultado.creados + resultado.actualizados > 0) this.recargas.next();
      });
  }

  protected revisar(alimento: AlimentoResponse): void {
    this.dialogos
      .open<RevisionAlergenosDialogComponent, AlimentoResponse, RevisionAlergenosData>(
        RevisionAlergenosDialogComponent,
        {
          titulo: 'Revisar alérgenos',
          size: 'xl',
          data: { alimento },
        },
      )
      .closed.subscribe((revisado) => {
        if (!revisado) return;
        this.toasts.exito('Alérgenos revisados', revisado.nombre);
        // En la cola de pendientes, el revisado sale de la lista.
        if (this.soloPendientes()) this.recargarYEnfocar();
        else this.reemplazar(revisado);
      });
  }

  protected async eliminar(alimento: AlimentoResponse): Promise<void> {
    const confirmado = await this.confirmacion.confirmar({
      titulo: `¿Eliminar «${alimento.nombre}»?`,
      mensaje:
        'Si algún usuario lo ha registrado en sus comidas, no se borra: se desactiva, deja de aparecer en las búsquedas y su historial lo conserva.',
      consecuencias: [
        'Deja de aparecer en el buscador de alimentos.',
        'Las comidas ya registradas conservan sus datos.',
      ],
      textoConfirmar: 'Eliminar',
      peligro: true,
    });
    if (!confirmado) return;
    this.eliminando.set(alimento.id);
    try {
      await firstValueFrom(this.catalogo.eliminarAlimento(alimento.id));
      this.toasts.exito('Alimento eliminado o desactivado', alimento.nombre);
      this.recargarYEnfocar();
    } catch (e) {
      this.toasts.error('No se ha podido eliminar el alimento', aApiError(e).detalle);
    } finally {
      this.eliminando.set(null);
    }
  }

  private enfocarLista(): void {
    const tabla = this.tabla();
    if (tabla) tabla.enfocar();
    else this.lista()?.nativeElement.focus();
  }

  private recargarYEnfocar(): void {
    this.enfocarTrasCarga = true;
    this.recargas.next();
  }

  private reemplazar(alimento: AlimentoResponse): void {
    this.pagina.update((pagina) =>
      pagina ? { ...pagina, content: pagina.content.map((a) => (a.id === alimento.id ? alimento : a)) } : pagina,
    );
  }

  private navegar(cambios: CambiosUrl, reemplazar = false): void {
    void this.router.navigate([], { queryParams: cambios, queryParamsHandling: 'merge', replaceUrl: reemplazar });
  }
}
