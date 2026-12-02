import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { map, startWith } from 'rxjs';

import type { EntrenamientoResponse, EstadoEntrenamiento, Intensidad, TipoActividadResponse } from '@core/models';
import { ETIQUETAS_ESTADO_ENTRENAMIENTO, ETIQUETAS_INTENSIDAD } from '@core/models/etiquetas';
import { EntrenamientosService } from '@core/services/entrenamientos.service';
import { PerfilService } from '@core/services/perfil.service';
import { TiposActividadService } from '@core/services/tipos-actividad.service';
import { aApiError } from '@core/util/api-error';
import { nombreDeporte } from '@core/util/deportes';
import { aplicarErroresServidor } from '@core/util/formularios';
import { formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsSkeletonComponent } from '@shared/ui/feedback/skeleton.component';
import { idUnico } from '@shared/ui/form/control-campo';
import type { NsOpcion } from '@shared/ui/form/control-valor';
import { NsFormFieldComponent } from '@shared/ui/form/form-field.component';
import { NsInputDirective } from '@shared/ui/form/input.directive';
import { NsQuantityInputComponent } from '@shared/ui/form/quantity-input.component';
import { NsSegmentedComponent } from '@shared/ui/form/segmented.component';
import { NsPanelMarcaComponent } from '@shared/ui/overlay/panel-marca.component';
import { type NsDialogService } from '@shared/ui/overlay/dialog.service';
import { type DeportePrincipal, deportesDisponibles } from '../onboarding/paso-deporte.component';
import { iconoDeporte } from './componentes/entrenamiento-item.component';
import {
  DISTANCIA_MAX,
  DURACION_MAX,
  DURACION_MIN,
  NOTAS_MAX,
  RPE_MAX,
  RPE_MIN,
  aEntrenamientoRequest,
  aFechaHoraLocal,
  crearFormularioEntrenamiento,
  desdeFechaHoraLocal,
  esFutura,
  valorInicial,
} from './entrenamiento-form';

const DESCRIPCION_INTENSIDAD: Record<Intensidad, string> = {
  BAJA: 'Ritmo cómodo: puedes hablar con normalidad.',
  MEDIA: 'Respiración acelerada: hablas con frases cortas.',
  ALTA: 'Esfuerzo exigente: cuesta decir más de unas palabras.',
};

/** Tarjetas de intensidad: barras (1-3) y frase corta. */
const DETALLE_INTENSIDAD: Record<Intensidad, { barras: number; frase: string }> = {
  BAJA: { barras: 1, frase: 'Hablas con normalidad' },
  MEDIA: { barras: 2, frase: 'Frases cortas' },
  ALTA: { barras: 3, frase: 'Apenas puedes hablar' },
};

const ICONOS_ESTADO: Record<EstadoEntrenamiento, string> = {
  PLANIFICADO: 'calendar-days',
  REALIZADO: 'circle-check',
  OMITIDO: 'circle-x',
};

const FECHA_LEGIBLE = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
const HORA_LEGIBLE = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });

/** Distancia: paso del − / + y atajos habituales de cada deporte. */
interface DistanciaDeporte {
  paso: number;
  atajos: { km: number; titulo?: string }[];
}
const atajos = (...km: number[]) => km.map((k) => ({ km: k }));

/**
 * Deportes en los que tiene sentido la distancia (por código del catálogo). En el resto (fitness,
 * CrossFit, gimnasio…) no se muestra el campo y, si se cambia a uno de ellos, se borra.
 */
const DISTANCIA_POR_DEPORTE: Readonly<Record<string, DistanciaDeporte>> = {
  SENDERISMO: { paso: 0.5, atajos: atajos(5, 10, 15, 20) },
  CAMINAR_5_6KMH: { paso: 0.5, atajos: atajos(2, 5, 8, 10) },
  CARRERA_9_7KMH: { paso: 0.5, atajos: atajos(5, 10, 21.1, 42.2) },
  CICLISMO_16_19KMH: { paso: 1, atajos: atajos(20, 40, 60, 100) },
  FUTBOL_PARTIDO: { paso: 0.5, atajos: atajos(6, 8, 10, 12) },
  BALONCESTO_PARTIDO: { paso: 0.5, atajos: atajos(3, 4, 5, 6) },
  PADEL: { paso: 0.5, atajos: atajos(2, 3, 4, 5) },
  TENIS_INDIVIDUAL: { paso: 0.5, atajos: atajos(2, 3, 4, 5) },
  NATACION_MODERADA: { paso: 0.1, atajos: atajos(0.5, 1, 1.5, 2) },
  TRIATLON: {
    paso: 0.5,
    atajos: [
      { km: 25.75, titulo: 'Sprint' },
      { km: 51.5, titulo: 'Olímpico' },
      { km: 113, titulo: 'Medio' },
      { km: 226, titulo: 'Ironman' },
    ],
  },
  ESQUI: { paso: 1, atajos: atajos(10, 20, 30, 40) },
  ESCALADA: { paso: 0.1, atajos: atajos(0.5, 1, 2, 5) },
};

/** Escala de esfuerzo percibido (RPE 1-10) en palabras. */
const NIVELES_RPE: { hasta: number; texto: string; detalle: string; clave: string }[] = [
  { hasta: 2, texto: 'Muy suave', detalle: 'Apenas notas el esfuerzo.', clave: 'suave' },
  { hasta: 4, texto: 'Suave', detalle: 'Cómodo; podrías seguir mucho rato.', clave: 'suave' },
  { hasta: 6, texto: 'Moderado', detalle: 'Notas el esfuerzo, pero lo mantienes.', clave: 'moderado' },
  { hasta: 8, texto: 'Duro', detalle: 'Exigente; te cuesta hablar.', clave: 'duro' },
  { hasta: 9, texto: 'Muy duro', detalle: 'Cerca de tu límite.', clave: 'maximo' },
  { hasta: 10, texto: 'Máximo', detalle: 'No podrías dar más.', clave: 'maximo' },
];

export interface EntrenamientoFormData {
  /** Entrenamiento que se edita; sin él, se crea uno. */
  entrenamiento?: EntrenamientoResponse | null;
  /** Día ("AAAA-MM-DD") para uno nuevo; por defecto, ahora. */
  fecha?: string | null;
}

/**
 * Abre el formulario en un panel de marca de 960 px (bottom sheet en móvil). Se cierra con el entrenamiento
 * guardado, o sin valor si se cancela.
 */
export function abrirEntrenamientoForm(dialogos: NsDialogService, data: EntrenamientoFormData = {}) {
  return dialogos.open<EntrenamientoFormComponent, EntrenamientoResponse, EntrenamientoFormData>(
    EntrenamientoFormComponent,
    { titulo: data.entrenamiento ? 'Editar entrenamiento' : 'Nuevo entrenamiento', size: 'xl', data },
  );
}

/**
 * Crear o editar un entrenamiento (NutriSport_API.md §6 Actividad y §8 EntrenamientoRequest): tipo
 * de actividad agrupado por categoría, estado (Realizado no se puede elegir con una fecha futura),
 * fecha y hora local (se envía en ISO con la zona), duración, intensidad, RPE (solo si está
 * realizado), distancia y notas. Si el servidor responde 422 PERFIL_REQUERIDO, se cierra y lleva a
 * /bienvenida.
 */
@Component({
  selector: 'app-entrenamiento-form',
  imports: [
    LucideDynamicIcon,
    NsAlertComponent,
    NsButtonComponent,
    NsFormFieldComponent,
    NsInputDirective,
    NsQuantityInputComponent,
    NsSegmentedComponent,
    NsPanelMarcaComponent,
    NsSkeletonComponent,
    ReactiveFormsModule,
  ],
  templateUrl: './entrenamiento-form.component.html',
  styleUrls: [
    './entrenamiento-form.component.scss',
    './entrenamiento-form-panel.component.scss',
    './entrenamiento-form-deportes.component.scss',
    './entrenamiento-form-controles.component.scss',
    './entrenamiento-form-intensidad.component.scss',
    './entrenamiento-form-rpe.component.scss',
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntrenamientoFormComponent {
  protected readonly ref = inject<DialogRef<EntrenamientoResponse>>(DialogRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly data = inject<EntrenamientoFormData | null>(DIALOG_DATA, { optional: true }) ?? {};
  private readonly entrenamientos = inject(EntrenamientosService);
  private readonly tiposActividad = inject(TiposActividadService);
  private readonly perfil = inject(PerfilService);
  private readonly router = inject(Router);

  protected readonly idFormulario = idUnico('ns-entrenamiento-form');
  protected readonly idRpe = idUnico('ns-rpe');
  protected readonly duracionMin = DURACION_MIN;
  protected readonly duracionMax = DURACION_MAX;
  protected readonly distanciaMax = DISTANCIA_MAX;
  protected readonly notasMax = NOTAS_MAX;
  protected readonly rpeMin = RPE_MIN;
  protected readonly rpeMax = RPE_MAX;

  protected readonly form = crearFormularioEntrenamiento(valorInicial(this.data.entrenamiento, this.data.fecha));
  private readonly valor = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });

  protected readonly futura = computed(() => esFutura(this.valor().fechaHora));
  protected readonly realizado = computed(() => this.valor().estado === 'REALIZADO');
  /** Id del error de grupo "futuro y realizado", enlazado con la fecha. */
  protected readonly idErrorFuturo = idUnico('ns-ef-error-futuro');
  protected readonly rpe = computed(() => this.valor().rpe);
  protected readonly notas = computed(() => this.valor().notas);

  protected readonly editando = !!this.data.entrenamiento;

  /** Actividad elegida (icono, categoría y MET para la explicación del gasto). */
  protected readonly tipoElegido = computed(() => {
    const codigo = this.valor().tipoActividadCodigo;
    if (!codigo) return null;
    const t = this.tipos().find((x) => x.codigo === codigo);
    return {
      icono: iconoDeporte(codigo),
      nombre: t?.nombre ?? nombreDeporte(codigo, this.data.entrenamiento?.tipoActividadNombre),
      categoria: t?.categoria ?? null,
      met: t?.met ?? null,
    };
  });
  protected readonly duracion = computed(() => this.valor().duracionMin);
  protected readonly atajosDuracion = [30, 45, 60, 90];
  protected readonly descripcionIntensidad = computed(() => DESCRIPCION_INTENSIDAD[this.valor().intensidad]);
  /** Texto del RPE elegido: «Duro», «Moderado»… */
  protected readonly nivelRpe = computed(() => {
    const r = this.rpe();
    return r === null ? null : (NIVELES_RPE.find((n) => r <= n.hasta) ?? NIVELES_RPE[NIVELES_RPE.length - 1]);
  });
  /** Pasos de la escala RPE con su zona de color (para las barras). */
  protected readonly escalaRpe = Array.from({ length: RPE_MAX - RPE_MIN + 1 }, (_, i) => {
    const valor = RPE_MIN + i;
    return { valor, clave: (NIVELES_RPE.find((n) => valor <= n.hasta) ?? NIVELES_RPE[NIVELES_RPE.length - 1]).clave };
  });
  protected readonly n = formatearNumero;

  protected readonly distancia = computed(() => this.valor().distanciaKm);
  /** Configuración de distancia del deporte elegido, o null si no aplica (no se muestra). */
  protected readonly distanciaDeporte = computed(() => {
    const codigo = this.valor().tipoActividadCodigo;
    return (codigo && DISTANCIA_POR_DEPORTE[codigo]) || null;
  });

  /** «5», «21,1», «25,75»: sin ceros de relleno. */
  protected km(valor: number): string {
    const decimales = (String(valor).split('.')[1] ?? '').length;
    return formatearNumero(valor, decimales);
  }

  /** «Hoy · 18:30», «Mañana · 07:00» o «lunes, 30 de noviembre · 18:30». */
  protected readonly fechaLegible = computed(() => {
    const d = desdeFechaHoraLocal(this.valor().fechaHora);
    if (!d) return null;
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const dia = new Date(d);
    dia.setHours(0, 0, 0, 0);
    const diferencia = Math.round((dia.getTime() - hoy.getTime()) / 86_400_000);
    const nombres: Record<number, string> = { [-1]: 'Ayer', 0: 'Hoy', 1: 'Mañana' };
    const texto = nombres[diferencia] ?? FECHA_LEGIBLE.format(d);
    return `${texto.charAt(0).toUpperCase()}${texto.slice(1)} · ${HORA_LEGIBLE.format(d)}`;
  });

  /** Obligatorios que faltan o no son válidos (para el estado del pie). */
  protected readonly pendientes = computed(() => {
    const v = this.valor();
    const faltan: string[] = [];
    if (!v.tipoActividadCodigo) faltan.push('deporte');
    if (!desdeFechaHoraLocal(v.fechaHora)) faltan.push('fecha');
    if (v.duracionMin === null || v.duracionMin < DURACION_MIN || v.duracionMin > DURACION_MAX) faltan.push('duración');
    return faltan;
  });

  protected ponerDuracion(min: number): void {
    this.form.controls.duracionMin.setValue(min);
    this.form.controls.duracionMin.markAsDirty();
  }

  protected ponerDistancia(km: number): void {
    this.form.controls.distanciaKm.setValue(km);
    this.form.controls.distanciaKm.markAsDirty();
  }

  /** Fecha y hora de ahora (redondeada a 5 min). */
  protected ponerAhora(): void {
    const d = new Date();
    d.setMinutes(d.getMinutes() - (d.getMinutes() % 5), 0, 0);
    this.form.controls.fechaHora.setValue(aFechaHoraLocal(d));
    this.form.controls.fechaHora.markAsDirty();
  }

  protected ponerRpe(valor: number): void {
    this.form.controls.rpe.setValue(valor);
    this.form.controls.rpe.markAsDirty();
  }

  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly tipos = signal<TipoActividadResponse[]>([]);
  /** Tarjetas de deporte (las mismas del onboarding) que el catálogo tiene activas. */
  protected readonly deportes = computed<DeportePrincipal[]>(() => {
    const lista = deportesDisponibles(this.tipos());
    // El deporte principal del perfil (/bienvenida), el primero.
    const principal = this.deportePerfil();
    const i = lista.findIndex((d) => d.codigo === principal);
    if (i > 0) lista.unshift(...lista.splice(i, 1));
    // Al editar uno cuya actividad no está entre las tarjetas, se añade la suya para no perderla.
    const e = this.data.entrenamiento;
    if (e && !lista.some((d) => d.codigo === e.tipoActividadCodigo)) {
      lista.push({
        codigo: e.tipoActividadCodigo,
        nombre: e.tipoActividadNombre,
        icono: iconoDeporte(e.tipoActividadCodigo),
      });
    }
    return lista;
  });
  /** Deporte principal del perfil (elegido en /bienvenida o en Perfil). */
  protected readonly deportePerfil = signal<string | null>(null);
  protected readonly nombreDeportePerfil = computed(() => {
    const codigo = this.deportePerfil();
    return codigo ? (this.deportes().find((d) => d.codigo === codigo)?.nombre ?? nombreDeporte(codigo)) : null;
  });
  protected readonly esqueletos = [1, 2, 3, 4, 5, 6, 7, 8];
  protected readonly idErrorDeporte = idUnico('ns-ef-error-deporte');

  /** Sin deporte tras tocarlo o intentar guardar. */
  protected errorDeporte(): boolean {
    const c = this.form.controls.tipoActividadCodigo;
    return c.invalid && c.touched;
  }
  protected readonly cargandoTipos = signal(true);
  protected readonly errorTipos = signal(false);

  /** Planificado y Realizado (este, no con fecha futura). Omitido solo si ya lo estaba. */
  protected readonly opcionesEstado = computed<NsOpcion<EstadoEntrenamiento>[]>(() => {
    const estados: EstadoEntrenamiento[] =
      this.data.entrenamiento?.estado === 'OMITIDO'
        ? ['PLANIFICADO', 'REALIZADO', 'OMITIDO']
        : ['PLANIFICADO', 'REALIZADO'];
    return estados.map((valor) => ({
      valor,
      etiqueta: ETIQUETAS_ESTADO_ENTRENAMIENTO[valor],
      icono: ICONOS_ESTADO[valor],
      deshabilitada: valor === 'REALIZADO' && this.futura(),
    }));
  });

  protected readonly intensidades = (['BAJA', 'MEDIA', 'ALTA'] as const).map((valor) => ({
    valor,
    etiqueta: ETIQUETAS_INTENSIDAD[valor],
    ...DETALLE_INTENSIDAD[valor],
  }));
  protected readonly intensidad = computed(() => this.valor().intensidad);
  protected readonly etiquetaIntensidad = computed(() => ETIQUETAS_INTENSIDAD[this.intensidad()].toLowerCase());

  constructor() {
    this.cargarTipos();
    this.cargarPerfil();
    // Al cambiar a un deporte sin distancia (gimnasio, CrossFit…), se borra la que hubiera.
    this.form.controls.tipoActividadCodigo.valueChanges.pipe(takeUntilDestroyed()).subscribe((codigo) => {
      if (!(codigo && DISTANCIA_POR_DEPORTE[codigo]) && this.form.controls.distanciaKm.value !== null) {
        this.form.controls.distanciaKm.setValue(null);
      }
    });
    // Al pasar a una fecha futura, un entrenamiento realizado pasa a planificado.
    this.form.controls.fechaHora.valueChanges
      .pipe(startWith(this.form.controls.fechaHora.value), takeUntilDestroyed())
      .subscribe((fechaHora) => {
        if (esFutura(fechaHora) && this.form.controls.estado.value === 'REALIZADO') {
          this.form.controls.estado.setValue('PLANIFICADO');
        }
      });
  }

  /**
   * Preferencias deportivas del perfil: su deporte principal va el primero, marcado como «Tu
   * deporte». En uno nuevo, además, se preselecciona y la duración parte de su duración media, si el
   * usuario aún no los ha cambiado. Sin perfil (o si falla), el formulario sigue igual.
   */
  private cargarPerfil(): void {
    this.perfil.obtener().subscribe({
      next: (p) => {
        this.deportePerfil.set(p.deportePrincipal || null);
        if (this.editando) return;
        const tipo = this.form.controls.tipoActividadCodigo;
        if (p.deportePrincipal && tipo.value === null && tipo.pristine && !tipo.touched) {
          tipo.setValue(p.deportePrincipal);
        }
        const duracion = this.form.controls.duracionMin;
        if (duracion.pristine && p.duracionMediaMin >= DURACION_MIN && p.duracionMediaMin <= DURACION_MAX) {
          duracion.setValue(p.duracionMediaMin);
        }
      },
      error: () => undefined,
    });
  }

  protected cargarTipos(): void {
    this.cargandoTipos.set(true);
    this.errorTipos.set(false);
    this.tiposActividad.listar().subscribe({
      next: (tipos) => {
        this.tipos.set(tipos);
        this.cargandoTipos.set(false);
      },
      error: () => {
        this.errorTipos.set(true);
        this.cargandoTipos.set(false);
      },
    });
  }

  /** Tras un envío no válido, lleva el foco (y el scroll) al primer campo con error. */
  private enfocarPrimerError(): void {
    afterNextRender(
      () => {
        const campo = this.host.nativeElement.querySelector<HTMLElement>(
          'ns-select.ng-invalid select, input.ng-invalid, ns-quantity-input.ng-invalid input, textarea.ng-invalid',
        );
        campo?.focus();
        campo?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
      },
      { injector: this.injector },
    );
  }

  protected quitarRpe(): void {
    this.form.controls.rpe.setValue(null);
    this.form.controls.rpe.markAsDirty();
  }

  protected guardar(): void {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.enfocarPrimerError();
      return;
    }
    const peticion = aEntrenamientoRequest(this.form.getRawValue());
    const existente = this.data.entrenamiento;
    this.enviando.set(true);
    this.error.set(null);
    (existente ? this.entrenamientos.editar(existente.id, peticion) : this.entrenamientos.crear(peticion)).subscribe({
      next: (guardado) => this.ref.close(guardado),
      error: (e: unknown) => {
        const error = aApiError(e);
        this.enviando.set(false);
        if (error.codigo === 'PERFIL_REQUERIDO') {
          // Sin perfil no se puede calcular el gasto: a completar el perfil.
          this.ref.close();
          void this.router.navigate(['/bienvenida']);
        } else if (error.status === 400 && aplicarErroresServidor(this.form, error)) {
          this.error.set('Revisa los campos marcados.');
        } else {
          this.error.set(error.detalle);
        }
      },
    });
  }
}
