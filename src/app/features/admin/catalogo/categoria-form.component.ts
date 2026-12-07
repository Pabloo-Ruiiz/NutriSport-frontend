import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, distinctUntilChanged, firstValueFrom, of, startWith, switchMap } from 'rxjs';

import type { CategoriaRequest, CategoriaResponse, TipoCategoria } from '@core/models';
import { AdminCatalogoService } from '@core/services/admin/admin-catalogo.service';
import { aApiError } from '@core/util/api-error';
import { aplicarErroresServidor } from '@core/util/formularios';
import { categoriasJerarquicas } from '@features/alimentos/alimento-form';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { idUnico } from '@shared/ui/form/control-campo';
import type { NsOpcion } from '@shared/ui/form/control-valor';
import { NsFormFieldComponent } from '@shared/ui/form/form-field.component';
import { NsInputDirective } from '@shared/ui/form/input.directive';
import { NsSegmentedComponent } from '@shared/ui/form/segmented.component';
import { NsSelectComponent } from '@shared/ui/form/select.component';
import { conDescendientes } from './categorias';
import { BloqueAlimentoComponent } from './componentes/bloque-alimento.component';

export const MAX_NOMBRE_CATEGORIA = 80;
export const MAX_SECCION_COMPRA = 40;
export const MAX_ORDEN_CATEGORIA = 999;

/**
 * Crear o editar una categoría (docs/api/admin.md §5 CategoriaRequest): nombre, tipo, padre del
 * mismo tipo, sección de la compra (solo alimentos) y orden 0–999. Como AlimentoFormComponent, no
 * pinta botones: el de guardar va fuera con `form` = `idFormulario` y lee `enviando`.
 *
 *   <app-categoria-form [categoria]="editando" tipo="ALIMENTO" [padreId]="padre" (guardado)="…" />
 *
 * El padre no puede ser la propia categoría ni una de sus descendientes. 409 (nombre repetido en
 * ese tipo, o cambiar el tipo de una categoría con elementos) y el resto de errores → ns-alert.
 * Dos bloques (datos · ubicación) con campos de 44 px en una rejilla de dos columnas iguales.
 */
@Component({
  selector: 'app-categoria-form',
  imports: [
    ReactiveFormsModule,
    NsAlertComponent,
    NsFormFieldComponent,
    NsInputDirective,
    NsSegmentedComponent,
    NsSelectComponent,
    BloqueAlimentoComponent,
  ],
  template: `
    <form class="ns-cf" [id]="idFormulario" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
      @if (error(); as mensaje) {
        <ns-alert type="error" titulo="No se ha podido guardar la categoría">{{ mensaje }}</ns-alert>
      }
      <p class="ns-cf__leyenda"><span class="ns-cf__asterisco" aria-hidden="true">*</span> Campo obligatorio</p>

      <app-bloque-alimento icono="tag" titulo="Datos de la categoría" ayuda="Cómo se llama y en qué posición aparece.">
        <div class="ns-cf__fila">
          <ns-form-field class="ns-cf__ancho" label="Nombre" obligatorio>
            <input
              nsInput
              type="text"
              formControlName="nombre"
              [maxlength]="maxNombre"
              autocomplete="off"
              placeholder="p. ej. Frutas"
            />
          </ns-form-field>
          <ns-form-field
            label="Tipo"
            obligatorio
            [hint]="categoria() ? 'Solo se puede cambiar si no tiene alimentos, recetas ni subcategorías.' : undefined"
          >
            <ns-segmented class="ns-cf__tipo" formControlName="tipo" [opciones]="tipos" />
          </ns-form-field>
          <ns-form-field label="Orden" hint="De 0 a 999: las de menor orden van primero." obligatorio>
            <input
              nsInput
              type="number"
              inputmode="numeric"
              formControlName="orden"
              min="0"
              [max]="maxOrden"
              step="1"
            />
          </ns-form-field>
        </div>
      </app-bloque-alimento>

      <app-bloque-alimento
        icono="folder-tree"
        titulo="Ubicación en el catálogo"
        ayuda="Sin categoría padre, es una categoría principal."
      >
        <div class="ns-cf__fila">
          <ns-form-field class="ns-cf__ancho" label="Categoría padre" hint="Del mismo tipo.">
            <ns-select formControlName="padreId" [opciones]="padres()" />
          </ns-form-field>
          @if (esAlimento()) {
            <ns-form-field
              class="ns-cf__ancho"
              label="Sección de la compra"
              hint="Opcional: agrupa la lista de la compra (p. ej. «Fruta y verdura»)."
            >
              <input
                nsInput
                type="text"
                formControlName="seccionCompra"
                [maxlength]="maxSeccion"
                autocomplete="off"
                placeholder="Sin sección"
              />
            </ns-form-field>
          }
        </div>
      </app-bloque-alimento>
    </form>
  `,
  styles: `
    .ns-cf {
      container: ns-cf / inline-size;
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-4);
    }
    .ns-cf__leyenda {
      margin: 0;
      color: var(--ns-text-tertiary);
      font: 500 0.75rem/1rem var(--ns-font-body);
    }
    .ns-cf__asterisco,
    .ns-cf ::ng-deep .ns-form-field__obligatorio {
      color: var(--ns-brand);
      font-weight: 700;
    }
    .ns-cf__fila {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--ns-space-4);
      align-items: start;
    }
    @container ns-cf (min-width: 440px) {
      .ns-cf__fila {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .ns-cf__ancho {
        grid-column: 1 / -1;
      }
    }
    /* Campos de 44 px, mismo fondo y borde. */
    .ns-cf ::ng-deep .ns-input,
    .ns-cf ::ng-deep .ns-select__nativo {
      height: 44px;
      border-color: var(--ns-border-input);
      background-color: var(--ns-va-hueco, var(--ns-surface));
    }
    .ns-cf__tipo {
      display: flex;
      width: 100%;
    }
    .ns-cf__tipo ::ng-deep .ns-segmented__grupo {
      padding: 3px;
      border: 1px solid var(--ns-border-input);
      background: var(--ns-va-hueco, var(--ns-surface-muted));
    }
    .ns-cf__tipo ::ng-deep .ns-segmented__opcion {
      height: 36px;
    }
    .ns-cf__tipo ::ng-deep .ns-segmented__opcion--activa {
      border-color: transparent;
      background: var(--ns-action-primary);
      color: #fff;
      font-weight: 600;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoriaFormComponent implements OnInit {
  /** Categoría que se edita; sin ella, se crea una. Se lee al crear el componente. */
  readonly categoria = input<CategoriaResponse | null>(null);
  /** Tipo al crear. */
  readonly tipo = input<TipoCategoria>('ALIMENTO');
  /** Padre al crear (p. ej. "Añadir subcategoría"). */
  readonly padreId = input<string | null>(null);
  readonly guardado = output<CategoriaResponse>();

  private readonly catalogo = inject(AdminCatalogoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly idFormulario = idUnico('ns-categoria-form');
  readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly maxNombre = MAX_NOMBRE_CATEGORIA;
  protected readonly maxSeccion = MAX_SECCION_COMPRA;
  protected readonly maxOrden = MAX_ORDEN_CATEGORIA;
  protected readonly tipos: NsOpcion<TipoCategoria>[] = [
    { valor: 'ALIMENTO', etiqueta: 'Alimentos', icono: 'apple' },
    { valor: 'RECETA', etiqueta: 'Recetas', icono: 'chef-hat' },
  ];

  protected readonly form = new FormGroup({
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(MAX_NOMBRE_CATEGORIA)],
    }),
    tipo: new FormControl<TipoCategoria>('ALIMENTO', { nonNullable: true, validators: Validators.required }),
    padreId: new FormControl<string | null>(null),
    seccionCompra: new FormControl('', { nonNullable: true, validators: Validators.maxLength(MAX_SECCION_COMPRA) }),
    orden: new FormControl<number | null>(0, [
      Validators.required,
      Validators.min(0),
      Validators.max(MAX_ORDEN_CATEGORIA),
      Validators.pattern(/^\d+$/),
    ]),
  });

  private readonly tipoActual = signal<TipoCategoria>('ALIMENTO');
  protected readonly esAlimento = computed(() => this.tipoActual() === 'ALIMENTO');
  /** Categorías del tipo elegido (para el padre). */
  private readonly delTipo = signal<CategoriaResponse[]>([]);
  protected readonly padres = computed<NsOpcion<string | null>[]>(() => {
    const lista = this.delTipo();
    const propia = this.categoria();
    const excluidas = propia ? conDescendientes(lista, propia.id) : new Set<string>();
    return [
      { valor: null, etiqueta: 'Ninguna (categoría principal)' },
      ...categoriasJerarquicas(lista)
        .filter((c) => !excluidas.has(c.id))
        .map((c) => ({ valor: c.id, etiqueta: c.etiqueta })),
    ];
  });

  ngOnInit(): void {
    const c = this.categoria();
    this.form.reset({
      nombre: c?.nombre ?? '',
      tipo: c?.tipo ?? this.tipo(),
      padreId: c ? c.padreId : this.padreId(),
      seccionCompra: c?.seccionCompra ?? '',
      orden: c?.orden ?? 0,
    });
    this.tipoActual.set(this.form.controls.tipo.value);

    const tipo = this.form.controls.tipo;
    tipo.valueChanges
      .pipe(
        startWith(tipo.value),
        distinctUntilChanged(),
        switchMap((t) => this.catalogo.categorias(t).pipe(catchError(() => of([] as CategoriaResponse[])))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((lista) => this.delTipo.set(lista));

    // Otro tipo: el padre ya no vale.
    tipo.valueChanges.pipe(distinctUntilChanged(), takeUntilDestroyed(this.destroyRef)).subscribe((t) => {
      this.tipoActual.set(t);
      this.form.controls.padreId.setValue(null);
    });
  }

  /** true si hay cambios sin guardar. */
  tieneCambios(): boolean {
    return this.form.dirty;
  }

  protected async guardar(): Promise<void> {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const req: CategoriaRequest = {
      nombre: v.nombre,
      tipo: v.tipo,
      orden: Number(v.orden),
      ...(v.padreId ? { padreId: v.padreId } : {}),
      ...(v.tipo === 'ALIMENTO' && v.seccionCompra.trim() ? { seccionCompra: v.seccionCompra } : {}),
    };
    const existente = this.categoria();
    this.enviando.set(true);
    this.error.set(null);
    try {
      const guardada = await firstValueFrom(
        existente ? this.catalogo.editarCategoria(existente.id, req) : this.catalogo.crearCategoria(req),
      );
      this.form.markAsPristine();
      this.guardado.emit(guardada);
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
