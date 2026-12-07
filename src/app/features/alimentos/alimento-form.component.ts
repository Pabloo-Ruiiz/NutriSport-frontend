import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideDynamicIcon } from '@lucide/angular';
import { firstValueFrom, map } from 'rxjs';

import type { Alergeno, AlimentoResponse, FuenteAlimento, Preparacion, UnidadBase } from '@core/models';
import { ETIQUETAS_ALERGENO, ETIQUETAS_FUENTE_ALIMENTO, ETIQUETAS_PREPARACION } from '@core/models/etiquetas';
import { AdminCatalogoService, FUENTES_CATALOGO } from '@core/services/admin/admin-catalogo.service';
import { AlimentosService } from '@core/services/alimentos.service';
import { CategoriasService } from '@core/services/categorias.service';
import { aApiError } from '@core/util/api-error';
import { aplicarErroresServidor } from '@core/util/formularios';
import { NsSourceBadgeComponent } from '@shared/ui/data/source-badge.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsCheckboxComponent } from '@shared/ui/form/checkbox.component';
import { NsChipGroupComponent } from '@shared/ui/form/chip-group.component';
import { idUnico } from '@shared/ui/form/control-campo';
import type { NsOpcion } from '@shared/ui/form/control-valor';
import { NsFormFieldComponent } from '@shared/ui/form/form-field.component';
import { NsInputDirective } from '@shared/ui/form/input.directive';
import { NsQuantityInputComponent } from '@shared/ui/form/quantity-input.component';
import { NsSegmentedComponent } from '@shared/ui/form/segmented.component';
import { NsSelectComponent } from '@shared/ui/form/select.component';
import { ICONOS_ALERGENO } from './iconos-alergeno';
import {
  type FormularioAlimento,
  MAX_PORCIONES,
  aAlimentoRequest,
  avisosAlimento,
  categoriasJerarquicas,
  crearFormularioAlimento,
  crearPorcion,
} from './alimento-form';

/** Longitud máxima de la referencia externa (código BEDCA, FDC ID de USDA, código de barras…). */
const MAX_REFERENCIA = 100;

/** Campos obligatorios que cuenta el progreso del pie («4 de 6 obligatorios»). */
const OBLIGATORIOS = ['nombre', 'categoriaId', 'kcal100', 'proteinas100', 'carbohidratos100', 'grasas100'] as const;

export type PestanaAlergenos = 'contiene' | 'trazas';

/** Diferencia (en %) entre las kcal escritas y las de los macros a partir de la cual se avisa. */
const TOLERANCIA_ENERGIA = 0.2;

export interface ProgresoAlimento {
  completos: number;
  total: number;
}

/** Reparto de la energía de los macros (4 kcal/g proteína e hidratos, 9 kcal/g grasa). */
export interface RepartoEnergia {
  kcalMacros: number;
  proteinas: number;
  carbohidratos: number;
  grasas: number;
  /** Las kcal escritas se alejan más de un 20 % de las de los macros. */
  descuadre: boolean;
}

/**
 * Crear o editar un alimento propio (NutriSport_API.md §5 AlimentoRequest, POST y PUT /alimentos).
 *
 * Bloques, en orden: 1 Información general (nombre y marca) · 2 Categoría e identificación
 * (categoría, preparación, unidad y, al crear en administración, fuente y referencia externa) ·
 * 3 Valores nutricionales · 4 Alérgenos e intolerancias · 5 Información adicional (dietas y porciones
 * caseras) · 6 Estado y verificación (solo administración, al editar; de solo lectura).
 *
 * Con  guarda con POST y PUT /admin/alimentos (alimentos públicos o de cualquier
 * usuario) y, solo al crear, añade la fuente y la referencia externa, que viajan en la query.
 * No pinta botones: quien lo usa pone el de guardar con `form` = `idFormulario` (p. ej. en el pie
 * de un ns-drawer) y lee `enviando`.
 *
 *   <app-alimento-form #formulario [alimento]="editando" (guardado)="alGuardar($event)" />
 *   <button nsButton type="submit" [attr.form]="formulario.idFormulario" [loading]="formulario.enviando()">Guardar</button>
 */
@Component({
  selector: 'app-alimento-form',
  imports: [
    ReactiveFormsModule,
    LucideDynamicIcon,
    NsAlertComponent,
    NsCheckboxComponent,
    NsChipGroupComponent,
    NsFormFieldComponent,
    NsInputDirective,
    NsQuantityInputComponent,
    NsSegmentedComponent,
    NsSelectComponent,
    NsSourceBadgeComponent,
  ],
  templateUrl: './alimento-form.component.html',
  styleUrls: [
    './alimento-form.component.scss',
    './alimento-form-nutricion.scss',
    './alimento-form-opciones.scss',
    './alimento-form-admin.scss',
  ],
  host: { '[class.ns-af--admin]': "modo() === 'admin'" },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlimentoFormComponent implements OnInit {
  /** Alimento que se edita; sin él, se crea uno nuevo. Se lee al crear el componente. */
  readonly alimento = input<AlimentoResponse | null>(null);
  readonly guardado = output<AlimentoResponse>();
  readonly valoresIniciales = input<{ nombre: string; marca: string | null } | null>(null);
  /** 'admin': endpoints de administración y, al crear, fuente y referencia externa. */
  readonly modo = input<'usuario' | 'admin'>('usuario');

  private readonly alimentos = inject(AlimentosService);
  private readonly adminCatalogo = inject(AdminCatalogoService);

  readonly idFormulario = idUnico('ns-alimento-form');
  readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly destroyRef = inject(DestroyRef);

  // Se crea en ngOnInit: `alimento` es un input y en el constructor aún no tiene valor.
  protected form = crearFormularioAlimento();

  protected readonly categorias = toSignal(
    inject(CategoriasService)
      .listar('ALIMENTO')
      .pipe(
        map((lista) =>
          categoriasJerarquicas(lista).map((c): NsOpcion<string> => ({ valor: c.id, etiqueta: c.etiqueta })),
        ),
      ),
    { initialValue: [] as NsOpcion<string>[] },
  );

  protected readonly preparaciones: NsOpcion<Preparacion>[] = (Object.keys(ETIQUETAS_PREPARACION) as Preparacion[]).map(
    (valor) => ({ valor, etiqueta: ETIQUETAS_PREPARACION[valor] }),
  );
  protected readonly unidades: NsOpcion<UnidadBase>[] = [
    { valor: 'G', etiqueta: 'Sólido (g)' },
    { valor: 'ML', etiqueta: 'Líquido (ml)' },
  ];
  protected readonly alergenos: NsOpcion<Alergeno>[] = (Object.keys(ETIQUETAS_ALERGENO) as Alergeno[]).map((valor) => ({
    valor,
    etiqueta: ETIQUETAS_ALERGENO[valor],
    icono: ICONOS_ALERGENO[valor],
  }));
  /** Pestaña visible del bloque de alérgenos: «Contiene» o «Puede contener trazas». */
  protected readonly pestanaAlergenos = signal<PestanaAlergenos>('contiene');
  protected readonly idAlergenos = idUnico('ns-af-alergenos');
  protected readonly maxPorciones = MAX_PORCIONES;

  // ---- Origen (solo administración, al crear)
  protected readonly origen = new FormGroup({
    fuente: new FormControl<FuenteAlimento>('ADMIN', { nonNullable: true, validators: Validators.required }),
    referenciaExterna: new FormControl('', { nonNullable: true, validators: Validators.maxLength(MAX_REFERENCIA) }),
  });
  protected readonly fuentes: NsOpcion<FuenteAlimento>[] = FUENTES_CATALOGO.map((valor) => ({
    valor,
    etiqueta: ETIQUETAS_FUENTE_ALIMENTO[valor],
  }));
  protected readonly maxReferencia = MAX_REFERENCIA;
  protected readonly conOrigen = computed(() => this.modo() === 'admin' && !this.alimento());
  /** Alimento que edita un administrador: su estado y verificación se muestran (solo lectura). */
  protected readonly estado = computed(() => (this.modo() === 'admin' ? this.alimento() : null));
  protected readonly idEstado = idUnico('ns-af-estado');

  private readonly valor = signal(this.form.getRawValue());
  protected readonly unidad = computed(() => (this.valor().unidadBase === 'ML' ? 'ml' : 'g'));
  protected readonly avisos = computed(() => avisosAlimento(this.valor()));

  /** Se intentó guardar con campos inválidos: desde entonces se cuentan los que faltan. */
  private readonly intentado = signal(false);

  /** Obligatorios completos y válidos (lo muestra el pie de quien lo usa). */
  readonly progreso = computed<ProgresoAlimento>(() => {
    this.valor();
    const completos = OBLIGATORIOS.filter((campo) => this.form.controls[campo].valid).length;
    return { completos, total: OBLIGATORIOS.length };
  });

  /** Campos por revisar tras intentar guardar (0 si no se ha intentado o ya está todo bien). */
  readonly porRevisar = computed(() => {
    this.valor();
    if (!this.intentado()) return 0;
    const { porciones, ...resto } = this.form.controls;
    const sueltos = Object.values(resto).filter((control) => control.invalid).length;
    const enPorciones = porciones.controls.reduce(
      (total, grupo) => total + Object.values(grupo.controls).filter((control) => control.invalid).length,
      0,
    );
    return sueltos + enPorciones + (this.conOrigen() && this.origen.invalid ? 1 : 0);
  });

  /** Reparto de la energía según los macros escritos; null hasta que haya alguno. */
  protected readonly reparto = computed<RepartoEnergia | null>(() => {
    const { kcal100, proteinas100, carbohidratos100, grasas100 } = this.valor();
    const kcal = {
      proteinas: Number(proteinas100 ?? 0) * 4,
      carbohidratos: Number(carbohidratos100 ?? 0) * 4,
      grasas: Number(grasas100 ?? 0) * 9,
    };
    const kcalMacros = kcal.proteinas + kcal.carbohidratos + kcal.grasas;
    if (!(kcalMacros > 0)) return null;
    const porcentaje = (parte: number) => Math.round((parte / kcalMacros) * 100);
    const escritas = kcal100 === null ? null : Number(kcal100);
    return {
      kcalMacros: Math.round(kcalMacros),
      proteinas: porcentaje(kcal.proteinas),
      carbohidratos: porcentaje(kcal.carbohidratos),
      grasas: porcentaje(kcal.grasas),
      descuadre:
        escritas !== null &&
        escritas > 0 &&
        Math.abs(escritas - kcalMacros) / Math.max(escritas, kcalMacros) > TOLERANCIA_ENERGIA,
    };
  });

  /** Número de alérgenos marcados en cada grupo (contador de cada pestaña). */
  protected readonly numContiene = computed(() => this.valor().alergenosContiene.length);
  protected readonly numTrazas = computed(() => this.valor().alergenosTrazas.length);
  /** Resumen de lo declarado, visible sea cual sea la pestaña abierta. */
  protected readonly resumenAlergenos = computed(() => {
    const nombres = (lista: Alergeno[]) => lista.map((a) => ETIQUETAS_ALERGENO[a]).join(', ');
    const { alergenosContiene, alergenosTrazas } = this.valor();
    return { contiene: nombres(alergenosContiene), trazas: nombres(alergenosTrazas) };
  });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  ngOnInit(): void {
    this.form = crearFormularioAlimento(this.alimento());
    if (!this.alimento() && this.valoresIniciales())
      this.form.patchValue({ nombre: this.valoresIniciales()!.nombre, marca: this.valoresIniciales()!.marca ?? '' });
    this.valor.set(this.form.getRawValue());
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.valor.set(this.form.getRawValue()));
  }

  private peticionGuardar(existente: AlimentoResponse | null, peticion: ReturnType<typeof aAlimentoRequest>) {
    if (this.modo() === 'admin') {
      if (existente) return this.adminCatalogo.editarAlimento(existente.id, peticion);
      const { fuente, referenciaExterna } = this.origen.getRawValue();
      return this.adminCatalogo.crearAlimento(peticion, fuente, referenciaExterna);
    }
    return existente ? this.alimentos.editar(existente.id, peticion) : this.alimentos.crear(peticion);
  }

  protected anadirPorcion(): void {
    const porciones = this.form.controls.porciones;
    if (porciones.length >= MAX_PORCIONES) return;
    porciones.push(crearPorcion());
    porciones.markAsDirty();
  }

  protected quitarPorcion(indice: number): void {
    this.form.controls.porciones.removeAt(indice);
    this.form.controls.porciones.markAsDirty();
  }

  /** Pestañas de alérgenos con las flechas (patrón tablist de WAI-ARIA). */
  protected alTeclearPestana(evento: KeyboardEvent): void {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(evento.key)) return;
    evento.preventDefault();
    const siguiente: PestanaAlergenos =
      evento.key === 'Home'
        ? 'contiene'
        : evento.key === 'End'
          ? 'trazas'
          : this.pestanaAlergenos() === 'contiene'
            ? 'trazas'
            : 'contiene';
    this.pestanaAlergenos.set(siguiente);
    this.host.nativeElement.querySelector<HTMLElement>(`#${this.idAlergenos}-${siguiente}`)?.focus();
  }

  /** Inválido y ya tocado: la tarjeta del dato se marca en rojo junto con su campo. */
  protected conError(campo: keyof FormularioAlimento['controls']): boolean {
    const control = this.form.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }

  /** Lleva el foco (y el scroll) al primer campo con error. */
  private irAlPrimerError(): void {
    afterNextRender(
      () => {
        const campo = this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]');
        if (!campo) return;
        campo.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
        campo.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  /** true si hay cambios sin guardar. */
  tieneCambios(): boolean {
    return this.form.dirty || (this.conOrigen() && this.origen.dirty);
  }

  protected async guardar(): Promise<void> {
    if (this.enviando()) return;
    const origenValido = !this.conOrigen() || this.origen.valid;
    if (this.form.invalid || !origenValido) {
      this.form.markAllAsTouched();
      this.origen.markAllAsTouched();
      this.intentado.set(true);
      this.irAlPrimerError();
      return;
    }
    const peticion = aAlimentoRequest(this.form.getRawValue());
    const existente = this.alimento();
    this.enviando.set(true);
    this.error.set(null);
    try {
      const alimento = await firstValueFrom(this.peticionGuardar(existente, peticion));
      this.form.markAsPristine();
      this.origen.markAsPristine();
      this.guardado.emit(alimento);
    } catch (e) {
      const error = aApiError(e);
      if (error.status === 400 && aplicarErroresServidor(this.form, error)) {
        this.error.set('Revisa los campos marcados.');
        return;
      }
      this.error.set(error.detalle);
    } finally {
      this.enviando.set(false);
    }
  }
}
