import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { firstValueFrom, map } from 'rxjs';

import type { AlimentoResponse, AlimentoResumenResponse } from '@core/models';
import { LayoutService } from '@core/layout/layout.service';
import { AlimentosService, MIN_CARACTERES_BUSQUEDA } from '@core/services/alimentos.service';
import { aApiError } from '@core/util/api-error';
import { formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsSkeletonComponent } from '@shared/ui/feedback/skeleton.component';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import { BusquedaReactiva } from '@shared/ui/form/busqueda';
import { NsResaltadoComponent } from '@shared/ui/form/combobox.component';
import { idUnico } from '@shared/ui/form/control-campo';
import { NsConfirmService } from '@shared/ui/overlay/confirm.service';
import { NsDialogService } from '@shared/ui/overlay/dialog.service';
import { AlimentoDialogComponent, type DatosDialogoAlimento } from './alimento-dialog.component';
import {
  type DatosFichaAlimento,
  FichaAlimentoDialogComponent,
  type ResultadoFichaAlimento,
} from './ficha-alimento-dialog.component';

/** Tamaño de cada página de GET /alimentos/propios (el máximo de la API). */
const TAMANO_PAGINA_PROPIOS = 50;

const esPropio = (a: { fuente: string }) => a.fuente === 'USUARIO';

/** De AlimentoResponse (al crear o editar) al resumen que muestra la lista. */
function aResumen(a: AlimentoResponse): AlimentoResumenResponse {
  return {
    id: a.id,
    nombre: a.nombre,
    marca: a.marca,
    kcal100: a.kcal100,
    proteinas100: a.proteinas100,
    carbohidratos100: a.carbohidratos100,
    grasas100: a.grasas100,
    fuente: a.fuente,
  };
}

/**
 * Mis alimentos (/mis-alimentos): alimentos privados del usuario.
 *
 * - Sin texto, todos tus alimentos con GET /alimentos/propios (los más recientes primero, de 50 en
 *   50 con «Cargar más»), más los creados o editados en esta sesión.
 * - Con texto, GET /alimentos (públicos y propios) filtrado a los propios (fuente = USUARIO).
 *
 * Crear y editar en AlimentoDialogComponent (diálogo de 960 px o bottom sheet); la ficha completa (GET /alimentos/{id})
 * en FichaAlimentoDialogComponent (panel de marca); eliminar con confirmación (si ya se ha usado en
 * alguna comida, el backend solo lo desactiva). Diseño: DESIGN.md «Mis alimentos».
 */
@Component({
  selector: 'app-mis-alimentos',
  imports: [LucideDynamicIcon, NsButtonComponent, NsResaltadoComponent, NsSkeletonComponent],
  templateUrl: './mis-alimentos.component.html',
  styleUrls: ['./mis-alimentos.component.scss', './mis-alimentos-lista.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MisAlimentosComponent {
  private readonly alimentos = inject(AlimentosService);
  private readonly confirmacion = inject(NsConfirmService);
  private readonly toasts = inject(NsToastService);

  protected readonly idBuscador = idUnico('ns-mis-alimentos');
  protected readonly minCaracteres = MIN_CARACTERES_BUSQUEDA;
  protected readonly formatear = formatearNumero;

  protected readonly busqueda = new BusquedaReactiva<AlimentoResumenResponse>((texto) =>
    this.alimentos.buscar(texto, { size: 50 }).pipe(map((pagina) => pagina.content.filter(esPropio))),
  );
  protected readonly buscando = computed(() => this.busqueda.estado() !== 'inactiva');
  /** Esqueletos: cargando los usados (sin texto) o la primera búsqueda (sin resultados previos). */
  protected readonly cargando = computed(() =>
    this.buscando() ? this.busqueda.estado() === 'cargando' : this.cargandoUsados(),
  );
  protected readonly resumenBusqueda = computed(() => {
    const n = this.lista().length;
    return n === 0
      ? 'Sin coincidencias'
      : n === 1
        ? '1 alimento propio encontrado'
        : `${n} alimentos propios encontrados`;
  });

  /** Tus alimentos (sin texto), de GET /alimentos/propios. */
  protected readonly usados = signal<AlimentoResumenResponse[]>([]);
  protected readonly cargandoUsados = signal(true);
  protected readonly errorUsados = signal<string | null>(null);
  /** Total de tus alimentos según el backend y página siguiente por cargar. */
  protected readonly totalPropios = signal(0);
  private readonly paginaSiguiente = signal(0);
  protected readonly hayMas = computed(() => this.usados().length < this.totalPropios());
  protected readonly cargandoMas = signal(false);
  /** «12 alimentos creados»: el total del backend, o lo que se ve si ya hay más (creados ahora). */
  protected readonly textoTotal = computed(() => {
    const n = Math.max(this.totalPropios(), this.lista().length);
    return n === 1 ? '1 alimento creado' : `${n} alimentos creados`;
  });
  /** Creados o editados en esta sesión: van arriba aunque la lista se cargara antes. */
  private readonly deEstaSesion = signal<AlimentoResumenResponse[]>([]);
  /** Eliminados en esta sesión (para quitarlos también de las listas ya cargadas). */
  private readonly eliminados = signal<ReadonlySet<string>>(new Set());

  protected readonly lista = computed(() => {
    const quitados = this.eliminados();
    const sesion = this.deEstaSesion();
    const porId = new Map(sesion.map((a) => [a.id, a]));
    const base = this.buscando() ? this.busqueda.resultados() : this.usados();
    // Lo editado en esta sesión sustituye a su versión antigua; lo creado va arriba (sin texto).
    const actualizados = base.map((a) => porId.get(a.id) ?? a);
    const extra = this.buscando() ? [] : sesion.filter((a) => !base.some((b) => b.id === a.id));
    return [...extra, ...actualizados].filter((a) => !quitados.has(a.id));
  });

  // ---- Diálogo de crear/editar (AlimentoDialogComponent)
  private readonly dialogos = inject(NsDialogService);
  private readonly layout = inject(LayoutService);
  protected readonly cargandoDetalle = signal<string | null>(null);
  protected readonly eliminando = signal<string | null>(null);
  // ---- Ficha completa (FichaAlimentoDialogComponent)
  protected readonly cargandoFicha = signal<string | null>(null);
  private readonly buscador = viewChild<ElementRef<HTMLInputElement>>('buscador');
  private readonly injector = inject(Injector);

  /** ?crear=1 (p. ej. «Crear alimento» del menú «+» en móvil): abre el formulario al llegar. */
  readonly crearAlLlegar = input<string | undefined>(undefined, { alias: 'crear' });
  private readonly router = inject(Router);

  constructor() {
    this.cargarUsados();
    effect(() => {
      if (!this.crearAlLlegar()) return;
      untracked(() => {
        this.crear();
        // Se quita de la URL para que volver a pulsarlo lo abra otra vez.
        void this.router.navigate([], { queryParams: { crear: null }, queryParamsHandling: 'merge', replaceUrl: true });
      });
    });
  }

  /** Primera página de tus alimentos (también «Volver a intentar»). */
  protected cargarUsados(): void {
    this.cargandoUsados.set(true);
    this.errorUsados.set(null);
    this.alimentos.propios({ size: TAMANO_PAGINA_PROPIOS }).subscribe({
      next: (pagina) => {
        this.usados.set(pagina.content);
        this.totalPropios.set(pagina.totalElements);
        this.paginaSiguiente.set(1);
        this.cargandoUsados.set(false);
      },
      error: () => {
        this.errorUsados.set('No hemos podido cargar tus alimentos.');
        this.cargandoUsados.set(false);
      },
    });
  }

  /** «Cargar más»: añade la página siguiente sin repetir los que ya están. */
  protected cargarMas(): void {
    if (this.cargandoMas()) return;
    this.cargandoMas.set(true);
    this.alimentos.propios({ page: this.paginaSiguiente(), size: TAMANO_PAGINA_PROPIOS }).subscribe({
      next: (pagina) => {
        const vistos = new Set(this.usados().map((a) => a.id));
        this.usados.update((lista) => [...lista, ...pagina.content.filter((a) => !vistos.has(a.id))]);
        this.totalPropios.set(pagina.totalElements);
        this.paginaSiguiente.update((n) => n + 1);
        this.cargandoMas.set(false);
      },
      error: (e) => {
        this.toasts.error('No hemos podido cargar más alimentos', aApiError(e).detalle);
        this.cargandoMas.set(false);
      },
    });
  }

  protected alEscribir(evento: Event): void {
    this.busqueda.escribir((evento.target as HTMLInputElement).value);
  }

  /** Borra el texto (botón «×», Escape o «Borrar búsqueda») y vuelve a los usados. */
  protected limpiar(): void {
    const input = this.buscador()?.nativeElement;
    if (input) {
      input.value = '';
      input.focus();
    }
    this.busqueda.escribir('');
  }

  protected async verFicha(alimento: AlimentoResumenResponse): Promise<void> {
    this.cargandoFicha.set(alimento.id);
    try {
      this.abrirFicha(await firstValueFrom(this.alimentos.detalle(alimento.id)));
    } catch (e) {
      this.toasts.error('No hemos podido abrir la ficha', aApiError(e).detalle);
    } finally {
      this.cargandoFicha.set(null);
    }
  }

  /** Ficha en un panel de marca; «Editar alimento» abre el formulario sin otra petición. */
  private abrirFicha(ficha: AlimentoResponse): void {
    this.dialogos
      .open<FichaAlimentoDialogComponent, ResultadoFichaAlimento, DatosFichaAlimento>(FichaAlimentoDialogComponent, {
        titulo: 'Ficha nutricional',
        size: 'lg',
        data: { alimento: ficha },
      })
      .closed.subscribe((resultado) => {
        if (resultado === 'editar') this.abrirFormulario(ficha);
      });
  }

  protected crear(): void {
    this.abrirFormulario(null);
  }

  /** Diálogo de 960 px en ordenador y bottom sheet en móvil; se cierra con el alimento guardado. */
  private abrirFormulario(alimento: AlimentoResponse | null): void {
    const ref = this.dialogos.open<AlimentoDialogComponent, AlimentoResponse, DatosDialogoAlimento>(
      AlimentoDialogComponent,
      {
        data: { alimento },
        size: 'xl',
        // Escape y el fondo los gestiona el diálogo: confirma antes de perder cambios.
        cerrable: false,
        // En ordenador, directo al nombre; en móvil, sin abrir el teclado de golpe.
        autoFocus: this.layout.esMovil() ? 'dialog' : 'input[formcontrolname="nombre"]',
      },
    );
    ref.closed.subscribe((guardado) => {
      if (guardado) this.alGuardar(guardado, alimento !== null);
    });
  }

  protected async editar(alimento: AlimentoResumenResponse): Promise<void> {
    this.cargandoDetalle.set(alimento.id);
    try {
      this.abrirFormulario(await firstValueFrom(this.alimentos.detalle(alimento.id)));
    } catch (e) {
      this.toasts.error('No hemos podido abrir el alimento', aApiError(e).detalle);
    } finally {
      this.cargandoDetalle.set(null);
    }
  }

  private alGuardar(alimento: AlimentoResponse, editado: boolean): void {
    const resumen = aResumen(alimento);
    this.deEstaSesion.update((lista) => [resumen, ...lista.filter((a) => a.id !== alimento.id)]);
    this.toasts.exito(editado ? 'Alimento guardado' : 'Alimento creado', alimento.nombre);
  }

  protected async eliminar(alimento: AlimentoResumenResponse): Promise<void> {
    const confirmado = await this.confirmacion.confirmar({
      titulo: `¿Eliminar «${alimento.nombre}»?`,
      mensaje: 'Si ya lo has usado en alguna comida, se desactivará y el historial lo conservará.',
      textoConfirmar: 'Eliminar',
      peligro: true,
    });
    if (!confirmado) return;
    this.eliminando.set(alimento.id);
    try {
      await firstValueFrom(this.alimentos.eliminar(alimento.id));
      this.eliminados.update((ids) => new Set([...ids, alimento.id]));
      this.toasts.exito('Alimento eliminado', alimento.nombre);
      // Su fila (y el botón que tenía el foco) desaparece: el foco va al buscador.
      afterNextRender(() => this.buscador()?.nativeElement.focus(), { injector: this.injector });
    } catch (e) {
      this.toasts.error('No hemos podido eliminar el alimento', aApiError(e).detalle);
    } finally {
      this.eliminando.set(null);
    }
  }
}
