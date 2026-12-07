import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { NgTemplateOutlet } from '@angular/common';
import type { ConnectedPosition } from '@angular/cdk/overlay';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import {
  Subject,
  catchError,
  combineLatest,
  debounceTime,
  filter,
  firstValueFrom,
  map,
  mergeMap,
  of,
  startWith,
  switchMap,
  tap,
} from 'rxjs';

import { iniciales } from '@core/layout/navegacion';
import type { EstadoUsuario, Pagina, UsuarioAdminResponse } from '@core/models';
import { AuthService } from '@core/services/auth.service';
import { AdminUsuariosService, FiltroUsuariosAdmin } from '@core/services/admin/admin-usuarios.service';
import { aApiError } from '@core/util/api-error';
import { esCuentaAdmin, fotoDeAvatar } from '@core/util/avatar';
import { EtiquetaPipe } from '@shared/pipes/etiqueta.pipe';
import { FechaCortaPipe } from '@shared/pipes/fecha-corta.pipe';
import { formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import { NsOpcion } from '@shared/ui/form/control-valor';
import { NsFormFieldComponent } from '@shared/ui/form/form-field.component';
import { NsSegmentedComponent } from '@shared/ui/form/segmented.component';
import { NsSelectComponent } from '@shared/ui/form/select.component';
import { NsConfirmService } from '@shared/ui/overlay/confirm.service';
import { NsPaginatorComponent } from '@shared/ui/nav/paginator.component';
import { NsDrawerComponent } from '@shared/ui/overlay/drawer.component';
import { UsuarioDetalleComponent } from './usuario-detalle.component';
import {
  OPCIONES_ORDEN,
  TAMANOS_PAGINA,
  TAMANO_POR_DEFECTO,
  confirmacionBloqueo,
  etiquetaOrden,
  leerEstado,
  leerOrdenUsuarios,
  leerPagina,
  leerTamano,
  rolesOrdenados,
} from './usuarios-admin';

/** Espera tras la última tecla antes de buscar. */
const DEBOUNCE_BUSQUEDA_MS = 300;
/** Fotos de perfil que se piden a la vez. */
const FOTOS_EN_PARALELO = 4;

/**
 * Usuarios (/admin/usuarios, DESIGN.md §7.17): búsqueda por nombre o email, panel «Filtros»
 * (estado y orden), tabla paginada en el servidor (tarjetas por debajo de 900 px de ancho) y detalle
 * en un drawer para consultar, cambiar roles y bloquear/desbloquear. En cada fila: «Ver detalle» y
 * un menú ⋯ con lo mismo y, al final, Bloquear (rojo) o Desbloquear (ámbar).
 *
 * El estado vive en la URL (?q=&estado=&page=&size=&sort=), así se puede compartir, recargar y
 * volver atrás. Los query params llegan como inputs (withComponentInputBinding).
 */
@Component({
  selector: 'app-usuarios-admin',
  imports: [
    CdkMenu,
    CdkMenuItem,
    CdkMenuTrigger,
    FormsModule,
    NgTemplateOutlet,
    LucideDynamicIcon,
    EtiquetaPipe,
    FechaCortaPipe,
    NsAlertComponent,
    NsButtonComponent,
    NsDrawerComponent,
    NsFormFieldComponent,
    NsPaginatorComponent,
    NsSegmentedComponent,
    NsSelectComponent,
    UsuarioDetalleComponent,
  ],
  templateUrl: './usuarios-admin.component.html',
  styleUrls: [
    './usuarios-admin-cabecera.scss',
    './usuarios-admin-estados.scss',
    './usuarios-admin-celdas.scss',
    './usuarios-admin.component.scss',
  ],
  host: { class: 'ns-ventana-alimento' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsuariosAdminComponent {
  private readonly servicio = inject(AdminUsuariosService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly confirmacion = inject(NsConfirmService);
  private readonly toasts = inject(NsToastService);

  // ---- Query params
  readonly q = input<string>();
  readonly estado = input<string>();
  readonly page = input<string>();
  readonly size = input<string>();
  readonly sort = input<string>();

  protected readonly filtro = computed<FiltroUsuariosAdmin>(() => ({
    q: this.q()?.trim() || null,
    estado: leerEstado(this.estado()),
    page: leerPagina(this.page()),
    size: leerTamano(this.size()),
    sort: leerOrdenUsuarios(this.sort()),
  }));
  protected readonly orden = computed(() => this.filtro().sort as string | null);
  protected readonly hayFiltros = computed(() => !!this.filtro().q || !!this.filtro().estado);
  /** Filtros del panel aplicados: estado y orden. */
  protected readonly numeroFiltros = computed(() => (this.filtro().estado ? 1 : 0) + (this.orden() ? 1 : 0));

  // ---- Datos: se piden de nuevo al cambiar el filtro (la URL) o al reintentar.
  // (Sin rxResource a propósito: sería su primer uso y metería ~8 kB en el bundle inicial.)
  protected readonly pagina = signal<Pagina<UsuarioAdminResponse> | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  private readonly recargas = new Subject<void>();
  protected readonly filas = computed(() => this.pagina()?.content ?? []);
  protected readonly total = computed(() => {
    const n = this.pagina()?.totalElements ?? 0;
    return n === 1 ? '1 usuario' : `${formatearNumero(n, 0)} usuarios`;
  });

  // ---- Búsqueda: el texto escrito sigue a la URL (atrás/adelante) hasta que se escribe.
  protected readonly texto = linkedSignal(() => this.q() ?? '');
  private readonly escritura = new Subject<string>();

  // ---- Panel «Filtros»: estado de la cuenta y orden (lo elegido, sin aplicar)
  protected readonly panelFiltros = signal(false);
  protected readonly borradorEstado = signal<EstadoUsuario | null>(null);
  protected readonly borradorOrden = signal<string | null>(null);
  protected readonly numeroBorrador = computed(() => (this.borradorEstado() ? 1 : 0) + (this.borradorOrden() ? 1 : 0));
  protected readonly opcionesEstado: NsOpcion<EstadoUsuario | null>[] = [
    { valor: null, etiqueta: 'Todos' },
    { valor: 'ACTIVO', etiqueta: 'Activos', icono: 'circle-check' },
    { valor: 'BLOQUEADO', etiqueta: 'Bloqueados', icono: 'lock' },
    { valor: 'ELIMINADO', etiqueta: 'Eliminados', icono: 'user-x' },
  ];
  protected readonly opcionesOrden: NsOpcion<string | null>[] = OPCIONES_ORDEN.map((o) => ({ ...o }));
  protected readonly chips = computed(() => {
    const chips: { clave: 'estado' | 'sort'; etiqueta: string }[] = [];
    const estado = this.filtro().estado;
    if (estado)
      chips.push({ clave: 'estado', etiqueta: this.opcionesEstado.find((o) => o.valor === estado)!.etiqueta });
    if (this.orden()) chips.push({ clave: 'sort', etiqueta: `Orden: ${etiquetaOrden(this.orden())}` });
    return chips;
  });
  protected readonly tamanos = TAMANOS_PAGINA;
  protected readonly rolesOrdenados = rolesOrdenados;
  protected readonly iniciales = iniciales;
  protected readonly esqueletos = [1, 2, 3, 4, 5, 6];
  protected readonly cargaInicial = computed(() => this.cargando() && !this.pagina());
  protected readonly sinResultados = computed(() => !this.cargando() && !!this.pagina() && this.filas().length === 0);
  /** Cuenta con la sesión iniciada: no puede bloquearse a sí misma. */
  protected readonly miId = computed(() => this.auth.cuenta()?.id ?? null);
  /** Fila con un bloqueo/desbloqueo en curso. */
  protected readonly ocupado = signal<string | null>(null);
  protected readonly posicionMenu: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 6 },
    { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -6 },
  ];

  // ---- Fotos de perfil: el listado no las trae; se piden por fila (GET /admin/usuarios/{id}/foto),
  // una vez por usuario y de pocas en pocas. Los administradores llevan el logotipo y no se piden.
  private readonly fotos = signal<ReadonlyMap<string, string | null>>(new Map());
  private readonly pedidas = new Set<string>();

  // ---- Detalle
  protected readonly drawerAbierto = signal(false);
  protected readonly seleccionado = signal<UsuarioAdminResponse | null>(null);

  constructor() {
    combineLatest([toObservable(this.filtro), this.recargas.pipe(startWith(undefined))])
      .pipe(
        tap(() => {
          this.cargando.set(true);
          this.error.set(null);
        }),
        switchMap(([filtro]) =>
          this.servicio.buscar(filtro).pipe(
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
      });

    toObservable(this.filas)
      .pipe(
        switchMap((filas) => filas.filter((u) => !esCuentaAdmin(u.roles))),
        filter((u) => !this.pedidas.has(u.id)),
        tap((u) => this.pedidas.add(u.id)),
        mergeMap(
          (u) =>
            this.servicio.foto(u.id).pipe(
              catchError(() => of(null)),
              map((foto) => [u.id, foto] as const),
            ),
          FOTOS_EN_PARALELO,
        ),
        takeUntilDestroyed(),
      )
      .subscribe(([id, foto]) => this.fotos.update((m) => new Map(m).set(id, foto)));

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

  protected cambiarTamano(size: number | null): void {
    this.navegar({ size: size === null || size === TAMANO_POR_DEFECTO ? null : size, page: null });
  }

  protected alEscribir(evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.texto.set(valor);
    this.escritura.next(valor);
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

  protected limpiarFiltros(): void {
    this.texto.set('');
    this.navegar({ q: null, estado: null, sort: null, page: null });
  }

  protected borrarBusqueda(): void {
    this.texto.set('');
    this.navegar({ q: null, page: null }, true);
  }

  // ---- Panel «Filtros»

  protected abrirFiltros(): void {
    this.borradorEstado.set(this.filtro().estado ?? null);
    this.borradorOrden.set(this.orden());
    this.panelFiltros.set(true);
  }

  protected aplicarFiltros(): void {
    this.panelFiltros.set(false);
    this.navegar({ estado: this.borradorEstado(), sort: this.borradorOrden(), page: null });
  }

  protected limpiarPanel(): void {
    this.borradorEstado.set(null);
    this.borradorOrden.set(null);
    this.aplicarFiltros();
  }

  protected quitarFiltro(clave: 'estado' | 'sort'): void {
    this.navegar({ [clave]: null, page: null });
  }

  // ---- Ordenación desde las cabeceras: asc → desc → sin ordenar

  protected ordenDe(campo: string): 'asc' | 'desc' | null {
    const [c, dir] = (this.orden() ?? '').split(',');
    return c === campo ? (dir as 'asc' | 'desc') : null;
  }

  protected ariaSort(...campos: string[]): 'ascending' | 'descending' | null {
    for (const campo of campos) {
      const dir = this.ordenDe(campo);
      if (dir) return dir === 'asc' ? 'ascending' : 'descending';
    }
    return null;
  }

  protected alternarOrden(campo: string): void {
    const dir = this.ordenDe(campo);
    this.ordenar(dir === null ? `${campo},asc` : dir === 'asc' ? `${campo},desc` : null);
  }

  // ---- Filas

  /** Clic en la fila (no en sus botones): abre el detalle. */
  protected alPulsarFila(evento: MouseEvent, usuario: UsuarioAdminResponse): void {
    if ((evento.target as HTMLElement).closest('button, a')) return;
    this.abrir(usuario);
  }

  /** Logotipo si es administrador; si no, su foto (null mientras carga o sin foto: iniciales). */
  protected avatar(u: UsuarioAdminResponse): string | null {
    return fotoDeAvatar(u.roles, this.fotos().get(u.id));
  }

  protected esAdmin(u: UsuarioAdminResponse): boolean {
    return u.roles.includes('ADMIN');
  }

  /** Bloquear o desbloquear desde el menú de la fila, con la misma confirmación que el detalle. */
  protected async cambiarBloqueo(u: UsuarioAdminResponse): Promise<void> {
    if (u.estado === 'ELIMINADO' || this.ocupado()) return;
    const bloquear = u.estado === 'ACTIVO';
    if (!(await this.confirmacion.confirmar(confirmacionBloqueo(u.nombre, bloquear)))) return;
    this.ocupado.set(u.id);
    try {
      const actualizado = await firstValueFrom(
        this.servicio.actualizar(u.id, { estado: bloquear ? 'BLOQUEADO' : 'ACTIVO' }),
      );
      this.alActualizar(actualizado);
      this.toasts.exito(bloquear ? 'Usuario bloqueado' : 'Usuario desbloqueado', u.nombre);
    } catch (e) {
      this.toasts.error(bloquear ? 'No se ha podido bloquear' : 'No se ha podido desbloquear', aApiError(e).detalle);
    } finally {
      this.ocupado.set(null);
    }
  }

  protected abrir(usuario: UsuarioAdminResponse): void {
    this.seleccionado.set(usuario);
    this.drawerAbierto.set(true);
  }

  /** El PATCH (del detalle o del menú) actualiza la fila sin volver a pedir la página. */
  protected alActualizar(usuario: UsuarioAdminResponse): void {
    if (this.seleccionado()?.id === usuario.id) this.seleccionado.set(usuario);
    this.pagina.update((pagina) =>
      pagina ? { ...pagina, content: pagina.content.map((u) => (u.id === usuario.id ? usuario : u)) } : pagina,
    );
  }

  /** null quita el parámetro de la URL. */
  private navegar(cambios: Record<string, string | number | null | undefined>, reemplazar = false): void {
    void this.router.navigate([], { queryParams: cambios, queryParamsHandling: 'merge', replaceUrl: reemplazar });
  }
}
