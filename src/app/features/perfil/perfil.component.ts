import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChildren,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { LucideDynamicIcon } from '@lucide/angular';
import { firstValueFrom, forkJoin } from 'rxjs';

import type { ConCambiosSinGuardar } from '@core/guards/cambios-sin-guardar.guard';
import {
  ConsentimientoRevocadoComponent,
  esConsentimientoRevocado,
} from '@core/layout/consentimiento-revocado.component';
import { iniciales } from '@core/layout/navegacion';
import type {
  ObjetivoDeportivo,
  ObjetivosResponse,
  PerfilResponse,
  PesoResponse,
  PreferenciaDto,
  TipoActividadResponse,
} from '@core/models';
import { ETIQUETAS_OBJETIVO } from '@core/models/etiquetas';
import { AuthService } from '@core/services/auth.service';
import { PerfilService } from '@core/services/perfil.service';
import { TiposActividadService } from '@core/services/tipos-actividad.service';
import { type ApiError, aApiError } from '@core/util/api-error';
import { ICONOS_DEPORTE } from '@core/util/deportes';

import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsSkeletonComponent } from '@shared/ui/feedback/skeleton.component';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import { NsConfirmService } from '@shared/ui/overlay/confirm.service';
import { PasoAlimentacionComponent } from '../onboarding/paso-alimentacion.component';
import { PasoDeporteComponent } from '../onboarding/paso-deporte.component';
import { PasoObjetivoComponent } from '../onboarding/paso-objetivo.component';
import { PasoSobreTiComponent } from '../onboarding/paso-sobre-ti.component';
import {
  PASOS_PERFIL,
  type PasoPerfil,
  aPerfilRequest,
  aPreferencias,
  aplicarErroresPerfil,
  crearFormularioPerfil,
  rellenarFormularioPerfil,
} from '../onboarding/perfil-form';
import { CabeceraPerfilComponent } from './componentes/cabecera-perfil.component';
import { TarjetaObjetivosComponent } from './tarjeta-objetivos.component';

interface Pestana {
  valor: PasoPerfil;
  etiqueta: string;
  icono: string;
  descripcion: string;
}

/** Pestañas en el mismo orden que PASOS_PERFIL. */
const PESTANAS: readonly Pestana[] = [
  {
    valor: 'sobreTi',
    etiqueta: 'Datos físicos',
    icono: 'user',
    descripcion: 'Tu edad, sexo, altura y peso: la base para calcular tu metabolismo.',
  },
  {
    valor: 'deporte',
    etiqueta: 'Deporte',
    icono: 'dumbbell',
    descripcion: 'Qué practicas, cuánto entrenas y cuánto te mueves fuera del entrenamiento.',
  },
  {
    valor: 'objetivo',
    etiqueta: 'Objetivo y macros',
    icono: 'goal',
    descripcion: 'Qué quieres conseguir: ajustamos tu energía y tus macros a ello.',
  },
  {
    valor: 'alimentacion',
    etiqueta: 'Alimentación',
    icono: 'salad',
    descripcion: 'Alergias, dietas, tus comidas del día y el tiempo que tienes para cocinar.',
  },
];

const ICONOS_OBJETIVO: Record<ObjetivoDeportivo, string> = {
  PERDER_GRASA: 'flame',
  MANTENER: 'scale',
  GANAR_MUSCULO: 'biceps-flexed',
  RENDIMIENTO: 'gauge',
  COMPETICION: 'trophy',
};

type Estado = 'cargando' | 'error' | 'listo' | 'revocado';

/**
 * Mi perfil (DESIGN.md «Mi perfil»): cabecera de marca con avatar, nombre, deporte y objetivo y
 * cuatro datos clave; pestañas con los mismos pasos que el onboarding y una barra de guardado por
 * pestaña; tarjeta de objetivos (lateral fija en escritorio, debajo en móvil).
 *
 * Cada pestaña guarda por separado:
 * - Datos físicos, Deporte y Objetivo: PUT /perfil con el perfil completo.
 * - Alimentación: PUT /perfil (comidas por día y tiempo de cocina van en el perfil) y
 *   PUT /perfil/preferencias.
 * Después recarga los objetivos y, si no son manuales, avisa de que se han recalculado.
 *
 * Cambios sin guardar: al cambiar de pestaña se pregunta (y, si se acepta, se descartan los de esa
 * pestaña); al salir de la página, cambiosSinGuardarGuard; al cerrar o recargar, el navegador.
 */
@Component({
  selector: 'app-perfil',
  imports: [
    CabeceraPerfilComponent,
    ConsentimientoRevocadoComponent,
    LucideDynamicIcon,
    NsAlertComponent,
    NsButtonComponent,
    NsSkeletonComponent,
    PasoSobreTiComponent,
    PasoDeporteComponent,
    PasoObjetivoComponent,
    PasoAlimentacionComponent,
    TarjetaObjetivosComponent,
  ],
  templateUrl: './perfil.component.html',
  styleUrl: './perfil.component.scss',
  host: { '(window:beforeunload)': 'alSalirDelNavegador($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PerfilComponent implements ConCambiosSinGuardar {
  private readonly auth = inject(AuthService);
  private readonly perfilService = inject(PerfilService);
  private readonly tiposActividad = inject(TiposActividadService);
  private readonly toasts = inject(NsToastService);
  private readonly confirmacion = inject(NsConfirmService);

  protected readonly form = crearFormularioPerfil();
  protected readonly pestanas = PESTANAS;
  protected readonly pestana = signal<PasoPerfil>('sobreTi');
  private readonly botonesPestana = viewChildren<ElementRef<HTMLButtonElement>>('botonPestana');

  protected readonly estado = signal<Estado>('cargando');
  protected readonly errorCarga = signal<string | null>(null);

  /** Último perfil guardado (la cabecera muestra lo guardado, no lo que se está editando). */
  protected readonly perfil = signal<PerfilResponse | null>(null);
  private readonly preferencias = signal<PreferenciaDto[]>([]);
  protected readonly objetivos = signal<ObjetivosResponse | null>(null);
  private readonly tipos = signal<TipoActividadResponse[]>([]);

  /** Pestaña que se está guardando, o null. */
  protected readonly guardando = signal<PasoPerfil | null>(null);
  protected readonly errorGuardado = signal<string | null>(null);
  protected readonly recalculado = signal(false);

  /** Pestañas con cambios sin guardar (se recalcula con cada evento del formulario). */
  private readonly eventos = toSignal(this.form.events);
  private readonly revision = signal(0);
  protected readonly sucias = computed(() => {
    this.eventos();
    this.revision();
    return new Set(PASOS_PERFIL.filter((p) => this.form.controls[p].dirty));
  });

  protected readonly avatar = computed(() => iniciales(this.auth.cuenta()?.nombre));
  protected readonly nombre = computed(() => this.auth.cuenta()?.nombre ?? '');
  protected readonly deporte = computed(() => {
    const codigo = this.perfil()?.deportePrincipal;
    return this.tipos().find((t) => t.codigo === codigo)?.nombre ?? codigo ?? '';
  });
  protected readonly iconoDeporte = computed(() => ICONOS_DEPORTE[this.perfil()?.deportePrincipal ?? ''] ?? 'activity');
  protected readonly objetivo = computed(() => {
    const objetivo = this.perfil()?.objetivo;
    return objetivo ? ETIQUETAS_OBJETIVO[objetivo] : '';
  });
  protected readonly iconoObjetivo = computed(() => {
    const objetivo = this.perfil()?.objetivo;
    return objetivo ? ICONOS_OBJETIVO[objetivo] : 'goal';
  });

  constructor() {
    void this.cargar();
    // Si se vuelve a dar el consentimiento (de revocado a vigente), se recarga. Solo en ese paso: si
    // la cuenta local aún dice "vigente" y el servidor responde 403, no debe recargar en bucle.
    let anterior = this.auth.consentimientoVigente();
    effect(() => {
      const vigente = this.auth.consentimientoVigente();
      if (vigente && !anterior && untracked(this.estado) === 'revocado') void this.cargar();
      anterior = vigente;
    });
  }

  tieneCambiosSinGuardar(): boolean {
    return this.estado() === 'listo' && this.form.dirty;
  }

  protected alSalirDelNavegador(evento: BeforeUnloadEvent): void {
    if (this.tieneCambiosSinGuardar()) evento.preventDefault();
  }

  protected etiquetaDe(paso: PasoPerfil): string {
    return PESTANAS.find((p) => p.valor === paso)!.etiqueta;
  }

  protected async cargar(): Promise<void> {
    this.estado.set('cargando');
    this.errorCarga.set(null);
    try {
      const { perfil, preferencias, objetivos } = await firstValueFrom(
        forkJoin({
          perfil: this.perfilService.obtener(),
          preferencias: this.perfilService.preferencias(),
          objetivos: this.perfilService.objetivos(),
        }),
      );
      rellenarFormularioPerfil(this.form, perfil, preferencias);
      this.perfil.set(perfil);
      this.preferencias.set(preferencias);
      this.objetivos.set(objetivos);
      this.estado.set('listo');
    } catch (e) {
      const error = aApiError(e);
      this.errorCarga.set(error.detalle);
      this.estado.set(esConsentimientoRevocado(error) ? 'revocado' : 'error');
    }
    // Solo para el nombre del deporte en la cabecera; si falla, se muestra el código.
    this.tiposActividad.listar().subscribe({ next: (tipos) => this.tipos.set(tipos), error: () => undefined });
  }

  /** Cambia de pestaña; si la actual tiene cambios sin guardar, pregunta y, si se acepta, los descarta. */
  protected async irAPestana(destino: PasoPerfil): Promise<void> {
    const actual = this.pestana();
    if (destino === actual) return;
    if (this.sucias().has(actual)) {
      const confirmado = await this.confirmacion.confirmar({
        titulo: '¿Cambiar de pestaña sin guardar?',
        mensaje: `Tienes cambios sin guardar en «${this.etiquetaDe(actual)}». Si cambias de pestaña, se descartarán.`,
        textoConfirmar: 'Descartar y cambiar',
        textoCancelar: 'Seguir editando',
      });
      if (!confirmado) return;
      this.descartar(actual);
    }
    this.errorGuardado.set(null);
    this.pestana.set(destino);
  }

  /** Flechas, Inicio y Fin mueven el foco entre pestañas; Enter o Espacio la abren (activación manual). */
  protected alTeclearPestana(evento: KeyboardEvent, indice: number): void {
    const total = PESTANAS.length;
    const destino = (
      {
        ArrowRight: (indice + 1) % total,
        ArrowLeft: (indice - 1 + total) % total,
        Home: 0,
        End: total - 1,
      } as Record<string, number | undefined>
    )[evento.key];
    if (destino === undefined) return;
    evento.preventDefault();
    this.botonesPestana()[destino]?.nativeElement.focus();
  }

  /** Vuelve la pestaña a lo último guardado. */
  protected descartar(paso: PasoPerfil): void {
    const perfil = this.perfil();
    if (!perfil) return;
    const guardado = crearFormularioPerfil();
    rellenarFormularioPerfil(guardado, perfil, this.preferencias());
    this.form.controls[paso].reset(guardado.controls[paso].getRawValue() as never);
    this.revision.update((v) => v + 1);
  }

  protected async guardar(paso: PasoPerfil): Promise<void> {
    if (this.guardando()) return;
    this.errorGuardado.set(null);
    this.recalculado.set(false);

    const grupo = this.form.controls[paso];
    if (grupo.invalid) {
      grupo.markAllAsTouched();
      return;
    }
    // PUT /perfil lleva el perfil completo: si otra pestaña tiene un error, hay que corregirlo antes.
    const otroPaso = PASOS_PERFIL.find((p) => p !== paso && this.form.controls[p].invalid);
    if (otroPaso) {
      this.form.controls[otroPaso].markAllAsTouched();
      this.errorGuardado.set(`Revisa la pestaña «${this.etiquetaDe(otroPaso)}»: tiene datos que no son válidos.`);
      return;
    }

    this.guardando.set(paso);
    const valor = this.form.getRawValue();
    try {
      const perfil = await firstValueFrom(this.perfilService.guardar(aPerfilRequest(valor)));
      if (paso === 'alimentacion') {
        const preferencias = await firstValueFrom(this.perfilService.guardarPreferencias(aPreferencias(valor)));
        this.form.controls.alimentacion.controls.preferencias.reset(preferencias);
        this.preferencias.set(preferencias);
      }
      this.perfil.set(perfil);
      // Lo enviado en PUT /perfil ya está guardado, sea de la pestaña que sea.
      for (const p of PASOS_PERFIL) {
        if (p !== 'alimentacion') this.form.controls[p].markAsPristine();
      }
      const { comidasPorDia, tiempoMaxCocinaMin } = this.form.controls.alimentacion.controls;
      comidasPorDia.markAsPristine();
      tiempoMaxCocinaMin.markAsPristine();
      this.revision.update((v) => v + 1);

      this.toasts.exito('Perfil guardado', `Los cambios de «${this.etiquetaDe(paso)}» ya están guardados.`);
      await this.recargarObjetivos();
    } catch (e) {
      this.mostrarErrorGuardado(aApiError(e));
    } finally {
      this.guardando.set(null);
    }
  }

  protected alCambiarObjetivos(objetivos: ObjetivosResponse): void {
    this.objetivos.set(objetivos);
    this.recalculado.set(false);
  }

  /**
   * Tras registrar un peso: si es el más reciente, el backend cambia el peso del perfil y recalcula
   * los objetivos. Se recargan ambos; el peso del formulario solo se actualiza si no se estaba
   * editando.
   */
  protected async alRegistrarPeso(_pesaje: PesoResponse): Promise<void> {
    try {
      const perfil = await firstValueFrom(this.perfilService.obtener());
      this.perfil.set(perfil);
      const peso = this.form.controls.sobreTi.controls.pesoKg;
      if (!peso.dirty) peso.reset(perfil.pesoKg);
      await this.recargarObjetivos();
    } catch {
      // El pesaje ya está guardado; si la recarga falla, se verá al volver a entrar.
    }
  }

  private async recargarObjetivos(): Promise<void> {
    const objetivos = await firstValueFrom(this.perfilService.objetivos());
    this.objetivos.set(objetivos);
    this.recalculado.set(!objetivos.manuales);
  }

  private mostrarErrorGuardado(error: ApiError): void {
    if (esConsentimientoRevocado(error)) {
      this.estado.set('revocado');
      return;
    }
    const paso = error.status === 400 ? aplicarErroresPerfil(this.form, error) : null;
    if (paso !== null) {
      this.pestana.set(PASOS_PERFIL[paso]);
      this.errorGuardado.set('Revisa los campos marcados.');
    } else {
      this.errorGuardado.set(error.detalle);
    }
  }
}
