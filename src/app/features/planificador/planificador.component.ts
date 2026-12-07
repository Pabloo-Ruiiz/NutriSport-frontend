import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { Observable } from 'rxjs';

import { LayoutService } from '@core/layout/layout.service';
import type { ListaCompraResponse, MenuResponse } from '@core/models';
import { ETIQUETAS_ESTADO_MENU } from '@core/models/etiquetas';
import { MenusService } from '@core/services/menus.service';
import { PerfilService } from '@core/services/perfil.service';
import { aApiError } from '@core/util/api-error';
import { hoyLocal, lunesDeLaSemana } from '@core/util/fechas';
import { GenerarListaDialogComponent, type GenerarListaData } from '@features/compra/generar-lista-dialog.component';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsSkeletonComponent } from '@shared/ui/feedback/skeleton.component';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import type { NsOpcion } from '@shared/ui/form/control-valor';
import { NsSelectComponent } from '@shared/ui/form/select.component';
import { NsConfirmService } from '@shared/ui/overlay/confirm.service';
import { NsDialogService } from '@shared/ui/overlay/dialog.service';
import { AnadirRecetaDrawerComponent } from './componentes/anadir-receta-drawer.component';
import { DiaPlanificadorComponent } from './componentes/dia-planificador.component';
import { ResumenDiaComponent } from './componentes/resumen-dia.component';
import {
  type AccionMenu,
  AccionesMenuDialogComponent,
  gruposAccionesMenu,
} from './dialogos/acciones-menu-dialog.component';
import { ResumenSemanaComponent } from './componentes/resumen-semana.component';
import { WeekPlannerComponent } from './componentes/week-planner.component';
import { DuplicarMenuDialogComponent, type DuplicarMenuData } from './dialogos/duplicar-menu-dialog.component';
import { GenerarMenuDialogComponent, type GenerarMenuData } from './dialogos/generar-menu-dialog.component';
import { RenombrarMenuDialogComponent, type RenombrarMenuData } from './dialogos/renombrar-menu-dialog.component';
import { type ColumnaSemana, etiquetaSemana } from './planificador';
import { PlanificadorEditor } from './planificador-editor';
import { PlanificadorMemoria, PlanificadorStore } from './planificador.store';

/** "AAAA-MM-DD" válida para ?semana= */
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Planificador semanal (/planificador, DESIGN.md §7.10 y docs/api/menus.md §7.5).
 *
 * - Cabecera: semana (‹ 23–29 nov 2026 ›), selector con los menús que se solapan con la semana,
 *   "Lista de la compra" (GenerarListaDialogComponent), "Regenerar" (o "Generar menú" si la semana está vacía) y el
 *   menú de acciones del menú elegido.
 * - Resumen del menú y, desde 768 px, la rejilla semanal; en móvil, la vista por día.
 * - Todo lo que devuelve el servidor se aplica con `PlanificadorStore.reemplazarMenu`: el cliente
 *   no recalcula nada. Las ediciones de comidas (añadir, sustituir, mover, bloquear, quitar,
 *   registrar) y regenerar van por PlanificadorEditor, provisto aquí.
 * - La semana visible va en la URL (?semana=AAAA-MM-DD, el lunes): se conserva al recargar.
 */
@Component({
  selector: 'app-planificador',
  imports: [
    AnadirRecetaDrawerComponent,
    CdkMenu,
    CdkMenuItem,
    RouterLink,
    CdkMenuTrigger,
    DiaPlanificadorComponent,
    FormsModule,
    LucideDynamicIcon,
    NsAlertComponent,
    NsButtonComponent,
    NsSelectComponent,
    NsSkeletonComponent,
    ResumenDiaComponent,
    ResumenSemanaComponent,
    WeekPlannerComponent,
  ],
  providers: [PlanificadorStore, PlanificadorEditor],
  templateUrl: './planificador.component.html',
  styleUrl: './planificador.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanificadorComponent {
  /** ?semana=AAAA-MM-DD (lunes de la semana; con withComponentInputBinding). Sin él, la semana actual. */
  readonly semanaParam = input<string | undefined>(undefined, { alias: 'semana' });

  private readonly router = inject(Router);
  protected readonly store = inject(PlanificadorStore);
  private readonly memoria = inject(PlanificadorMemoria);
  protected readonly editor = inject(PlanificadorEditor);
  private readonly menusService = inject(MenusService);
  private readonly perfilService = inject(PerfilService);
  /** Franjas del perfil: filas del planificador (el backend genera los menús con ellas). */
  protected readonly tiposComida = this.perfilService.tiposComida;
  private readonly dialogos = inject(NsDialogService);
  private readonly confirmacion = inject(NsConfirmService);
  private readonly toast = inject(NsToastService);
  protected readonly esMovil = inject(LayoutService).esMovil;

  protected readonly hoy = hoyLocal();
  private readonly lunesActual = lunesDeLaSemana(this.hoy);

  protected readonly menu = this.store.menu;
  protected readonly etiqueta = computed(() => etiquetaSemana(this.store.semana()));
  protected readonly esSemanaActual = computed(() => this.store.semana() === this.lunesActual);
  /**
   * Menús de la semana para el selector; los que no están activos llevan su estado. Los archivados
   * (p. ej. los que sustituyó un menú generado después) no se ofrecen, salvo el que se está viendo.
   */
  protected readonly opcionesMenu = computed<NsOpcion<string>[]>(() => {
    const actual = this.menu()?.id;
    return this.store
      .menusSemana()
      .filter((m) => m.estado !== 'ARCHIVADO' || m.id === actual)
      .map((m) => ({
        valor: m.id,
        etiqueta: m.estado === 'ACTIVO' ? m.nombre : `${m.nombre} · ${ETIQUETAS_ESTADO_MENU[m.estado]}`,
      }));
  });

  /**
   * Día elegido en la vista móvil: se conserva si sigue en la semana visible; si no, hoy (si está en
   * ella) o el lunes.
   */
  protected readonly fechaDia = linkedSignal<string, string>({
    source: this.store.semana,
    computation: (lunes, anterior) => {
      if (anterior && lunesDeLaSemana(anterior.value) === lunes) return anterior.value;
      return lunesDeLaSemana(this.hoy) === lunes ? this.hoy : lunes;
    },
  });

  /** Columna del día elegido (resumen del día en ordenador). */
  protected readonly columnaElegida = computed<ColumnaSemana>(() => {
    const fecha = this.fechaDia();
    return { fecha, dia: this.menu()?.dias.find((d) => d.fecha === fecha) ?? null };
  });
  protected readonly numeroComidas = computed(() => this.menu()?.dias.reduce((n, d) => n + d.comidas.length, 0) ?? 0);
  protected readonly consumidas = computed(
    () => this.menu()?.dias.reduce((n, d) => n + d.comidas.filter((c) => c.consumida).length, 0) ?? 0,
  );

  /** Una acción del menú en curso (favorito, archivar, eliminar…). */
  protected readonly ocupado = signal(false);

  constructor() {
    this.perfilService.cargarTiposComida();
    // La semana sale de la URL (?semana=): así se conserva al recargar y al volver atrás. La primera
    // vez fija la semana y carga; después, cada cambio de la URL lleva a esa semana.
    let primeraVez = true;
    effect(() => {
      const param = this.semanaParam();
      untracked(() => {
        const conParam = !!param && FECHA.test(param);
        if (primeraVez) {
          primeraVez = false;
          // Sin ?semana= (p. ej. al volver desde el menú lateral) se recupera la última semana vista,
          // para no perder de vista un menú recién generado para la semana siguiente. Si es la primera
          // visita de la sesión (tras recargar o volver a entrar) y la semana actual no tiene menú, se
          // abre la del próximo menú que el usuario ya generó (los menús se guardan en el servidor).
          const lunes = conParam ? lunesDeLaSemana(param) : (this.memoria.semana ?? this.lunesActual);
          const irAlProximo = !conParam && this.memoria.semana === null;
          this.store.semana.set(lunes);
          this.store.cargar(this.memoria.menuId ?? undefined, irAlProximo);
        } else {
          const lunes = conParam ? lunesDeLaSemana(param) : this.lunesActual;
          this.store.irASemana(lunes);
        }
      });
    });
    // Y al revés: al cambiar de semana (flechas, "Esta semana", tira de fechas) se actualiza la URL
    // sin añadir una entrada al historial. La semana actual no lleva parámetro.
    effect(() => {
      const lunes = this.store.semana();
      untracked(() => {
        const valor = lunes === this.lunesActual ? null : lunes;
        if ((this.semanaParam() ?? null) === valor) return;
        void this.router.navigate([], {
          queryParams: { semana: valor },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      });
    });
    // Se recuerda la semana y el menú elegido para recuperarlos al volver al planificador.
    effect(() => {
      this.memoria.semana = this.store.semana();
    });
    effect(() => {
      const id = this.store.menu()?.id;
      if (id) this.memoria.menuId = id;
    });
  }

  // ---- Semana

  protected semanaAnterior(): void {
    this.store.semanaAnterior();
  }

  protected semanaSiguiente(): void {
    this.store.semanaSiguiente();
  }

  protected irASemanaActual(): void {
    this.store.irASemana(this.hoy);
  }

  /** En móvil: al elegir en la tira un día de otra semana, se cambia de semana. */
  protected elegirDia(fecha: string): void {
    this.fechaDia.set(fecha);
    if (lunesDeLaSemana(fecha) !== this.store.semana()) this.store.irASemana(fecha);
  }

  protected seleccionarMenu(id: string | null): void {
    if (id && id !== this.menu()?.id) this.store.seleccionar(id);
  }

  // ---- Generar

  protected generar(): void {
    // Propone la semana visible si aún no ha pasado (en la actual, desde hoy); si no, el diálogo
    // propone el próximo lunes.
    const lunes = this.store.semana();
    const fechaPreferida = lunes < this.lunesActual ? null : lunes < this.hoy ? this.hoy : lunes;
    this.dialogos
      .open<GenerarMenuDialogComponent, MenuResponse, GenerarMenuData>(GenerarMenuDialogComponent, {
        titulo: 'Generar menú',
        size: 'md',
        data: { fechaPreferida },
      })
      .closed.subscribe((menu) => {
        if (!menu) return;
        this.store.reemplazarMenu(menu);
        this.toast.exito('Menú generado', menu.nombre);
      });
  }

  /** Genera la lista de la compra del menú (entero o unos días) y la abre. */
  protected listaCompra(): void {
    const menu = this.menu();
    if (!menu) return;
    this.dialogos
      .open<GenerarListaDialogComponent, ListaCompraResponse, GenerarListaData>(GenerarListaDialogComponent, {
        titulo: 'Lista de la compra',
        size: 'sm',
        data: { menu },
      })
      .closed.subscribe((lista) => {
        if (!lista) return;
        if (lista.total === 0) this.toast.info('Lista creada sin productos', 'No hay nada que comprar en esos días.');
        else this.toast.exito('Lista de la compra creada', lista.nombre);
        void this.router.navigate(['/compra', lista.id]);
      });
  }

  // ---- Acciones del menú (⋯): desplegable en ordenador, panel inferior en móvil

  protected readonly gruposAcciones = gruposAccionesMenu;

  protected abrirAccionesMovil(menu: MenuResponse): void {
    this.dialogos
      .open<AccionesMenuDialogComponent, AccionMenu, { menu: MenuResponse }>(AccionesMenuDialogComponent, {
        titulo: 'Acciones del menú',
        size: 'sm',
        data: { menu },
      })
      .closed.subscribe((accion) => {
        if (accion) this.ejecutar(accion, menu);
      });
  }

  protected ejecutar(accion: AccionMenu, menu: MenuResponse): void {
    switch (accion) {
      case 'generar':
        this.generar();
        break;
      case 'favorito':
        this.cambiarFavorito(menu);
        break;
      case 'renombrar':
        this.renombrar(menu);
        break;
      case 'duplicar':
        this.duplicar(menu);
        break;
      case 'archivar':
        this.cambiarArchivado(menu);
        break;
      case 'eliminar':
        void this.eliminar(menu);
        break;
    }
  }

  protected cambiarFavorito(menu: MenuResponse): void {
    const favorito = !menu.favorito;
    this.actualizar(this.menusService.actualizar(menu.id, { favorito }), (m) =>
      this.toast.exito(favorito ? 'Guardado como favorito' : 'Quitado de favoritos', m.nombre),
    );
  }

  protected cambiarArchivado(menu: MenuResponse): void {
    const estado = menu.estado === 'ARCHIVADO' ? 'ACTIVO' : 'ARCHIVADO';
    this.actualizar(this.menusService.actualizar(menu.id, { estado }), (m) =>
      this.toast.exito(estado === 'ARCHIVADO' ? 'Menú archivado' : 'Menú reactivado', m.nombre),
    );
  }

  protected renombrar(menu: MenuResponse): void {
    this.dialogos
      .open<RenombrarMenuDialogComponent, MenuResponse, RenombrarMenuData>(RenombrarMenuDialogComponent, {
        titulo: 'Renombrar menú',
        size: 'sm',
        data: { menu },
      })
      .closed.subscribe((actualizado) => {
        if (actualizado) this.store.reemplazarMenu(actualizado);
      });
  }

  protected duplicar(menu: MenuResponse): void {
    this.dialogos
      .open<DuplicarMenuDialogComponent, MenuResponse, DuplicarMenuData>(DuplicarMenuDialogComponent, {
        titulo: 'Duplicar en otra semana',
        size: 'sm',
        data: { menu },
      })
      .closed.subscribe((copia) => {
        if (!copia) return;
        this.store.reemplazarMenu(copia);
        this.toast.exito('Menú duplicado', copia.nombre);
      });
  }

  protected async eliminar(menu: MenuResponse): Promise<void> {
    const confirmado = await this.confirmacion.confirmar({
      titulo: '¿Eliminar el menú?',
      mensaje: `Se borrará «${menu.nombre}» con sus comidas planificadas. Las comidas que ya registraste se conservan.`,
      textoConfirmar: 'Eliminar menú',
      peligro: true,
    });
    if (!confirmado || this.ocupado()) return;
    this.ocupado.set(true);
    this.menusService.eliminar(menu.id).subscribe({
      next: () => {
        this.ocupado.set(false);
        this.store.quitarMenu(menu.id);
        this.toast.exito('Menú eliminado', menu.nombre);
      },
      error: (e: unknown) => {
        this.ocupado.set(false);
        this.toast.error('No se ha podido eliminar el menú', aApiError(e).detalle);
      },
    });
  }

  private actualizar(peticion: Observable<MenuResponse>, alTerminar: (menu: MenuResponse) => void): void {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    peticion.subscribe({
      next: (menu) => {
        this.ocupado.set(false);
        this.store.reemplazarMenu(menu);
        alTerminar(menu);
      },
      error: (e: unknown) => {
        this.ocupado.set(false);
        this.toast.error('No se ha podido guardar el cambio', aApiError(e).detalle);
      },
    });
  }
}
