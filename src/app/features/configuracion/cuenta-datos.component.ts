import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';

import type { Unidades } from '@core/models';
import { iniciales } from '@core/layout/navegacion';
import { AuthService } from '@core/services/auth.service';
import { FotoPerfilService } from '@core/services/foto-perfil.service';
import { CuentaService } from '@core/services/cuenta.service';
import { aApiError } from '@core/util/api-error';
import { aplicarErroresServidor } from '@core/util/formularios';
import { noSoloEspacios } from '@core/util/validadores';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import type { NsOpcion } from '@shared/ui/form/control-valor';
import { NsFormFieldComponent } from '@shared/ui/form/form-field.component';
import { NsInputDirective } from '@shared/ui/form/input.directive';
import { NsSelectComponent } from '@shared/ui/form/select.component';
import { NsSwitchComponent } from '@shared/ui/form/switch.component';
import { NsDialogService } from '@shared/ui/overlay/dialog.service';
import { FotoPerfilDialogComponent } from '../perfil/componentes/foto-perfil-dialog.component';

/**
 * Configuración › Cuenta (DESIGN.md «Configuración»): nombre y unidades (de momento solo el sistema
 * métrico) en dos columnas, el email de acceso con «Cambiar email» y los patrones detectados en una
 * tarjeta-conmutador → PATCH /cuenta. El pie dice si hay cambios sin guardar.
 */
@Component({
  selector: 'app-cuenta-datos',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    LucideDynamicIcon,
    NsAlertComponent,
    NsButtonComponent,
    NsFormFieldComponent,
    NsInputDirective,
    NsSelectComponent,
    NsSwitchComponent,
  ],
  template: `
    <header class="ns-seccion__cabecera">
      <span class="ns-bloque__icono" aria-hidden="true"><svg lucideIcon="user" [size]="20"></svg></span>
      <div class="ns-bloque__titulos">
        <h2 class="ns-seccion__titulo">Cuenta</h2>
        <p class="ns-seccion__texto">Cómo te llamamos, en qué unidades ves tus datos y qué avisos recibes.</p>
      </div>
    </header>

    <form class="ns-bloque" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
      <div class="ns-bloque__cabecera">
        <span class="ns-bloque__icono" aria-hidden="true"><svg lucideIcon="badge-check" [size]="20"></svg></span>
        <div class="ns-bloque__titulos">
          <h3 class="ns-bloque__titulo">Datos de la cuenta</h3>
          <p class="ns-bloque__texto">Tu nombre aparece en la aplicación; el email lo usas para entrar.</p>
        </div>
      </div>

      <div class="ns-bloque__cuerpo">
        @if (error(); as error) {
          <ns-alert type="error">{{ error }}</ns-alert>
        }
        <div class="ns-bloque__rejilla">
          <ns-form-field label="Nombre" obligatorio>
            <input nsInput type="text" formControlName="nombre" autocomplete="name" maxlength="80" />
          </ns-form-field>
          <ns-form-field label="Unidades" hint="Por ahora solo está disponible el sistema métrico (kg, cm, g).">
            <ns-select formControlName="unidades" [opciones]="unidades" />
          </ns-form-field>
        </div>

        <div class="ns-dato">
          <span class="ns-cuenta__foto" aria-hidden="true">
            @if (foto(); as f) {
              <img class="ns-avatar-foto" [src]="f" alt="" />
            } @else {
              {{ iniciales() }}
            }
          </span>
          <span class="ns-dato__textos">
            Foto de perfil
            <strong>{{ esLogo() ? 'Logotipo de NutriSport' : foto() ? 'Personalizada' : 'Tus iniciales' }}</strong>
          </span>
          @if (!esLogo()) {
            <button nsButton type="button" variant="secondary" size="sm" icon="camera" (click)="cambiarFoto()">
              Cambiar foto
            </button>
          }
        </div>

        <div class="ns-dato">
          <svg lucideIcon="mail-check" [size]="18" aria-hidden="true"></svg>
          <span class="ns-dato__textos">
            Email de acceso
            <strong>{{ email() }}</strong>
          </span>
          <a class="ns-cuenta__enlace" routerLink="../seguridad">Cambiar email</a>
        </div>

        <!-- Patrones detectados: tarjeta-conmutador -->
        <div class="ns-cuenta__patrones" [class.ns-cuenta__patrones--activo]="insightsActivos()">
          <span class="ns-bloque__icono" aria-hidden="true"><svg lucideIcon="sparkles" [size]="18"></svg></span>
          <div class="ns-cuenta__patrones-textos">
            <ns-switch formControlName="insightsActivos">Recibir patrones detectados</ns-switch>
            <p class="ns-bloque__nota">
              Cada noche analizamos tus últimas 4 semanas y te avisamos de patrones como poca proteína o una tendencia
              de peso contraria a tu objetivo.
            </p>
          </div>
        </div>
      </div>

      <footer class="ns-bloque__pie">
        <p class="ns-estado" aria-live="polite">
          @if (sucio()) {
            <span class="ns-estado__punto" aria-hidden="true"></span>
            Tienes cambios sin guardar
          } @else {
            <svg lucideIcon="circle-check" [size]="16" aria-hidden="true"></svg>
            Todo guardado
          }
        </p>
        <button nsButton type="submit" icon="check" [loading]="enviando()" [disabled]="!sucio()">
          Guardar cambios
        </button>
      </footer>
    </form>
  `,
  styleUrls: ['./secciones.scss'],
  styles: `
    .ns-cuenta__foto {
      display: grid;
      flex-shrink: 0;
      place-items: center;
      width: 40px;
      height: 40px;
      overflow: hidden;
      border: 2px solid var(--ns-brand);
      border-radius: var(--ns-radius-full);
      background: var(--ns-action-primary);
      color: var(--ns-text-inverse);
      font: 800 0.875rem/1 var(--ns-font-display);
    }
    .ns-cuenta__enlace {
      flex-shrink: 0;
      color: var(--ns-brand);
      font: 600 0.8125rem/1.25rem var(--ns-font-body);
    }
    .ns-cuenta__patrones {
      display: flex;
      align-items: flex-start;
      gap: var(--ns-space-3);
      padding: var(--ns-space-4);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      background: rgba(9, 34, 23, 0.55);
      transition: border-color var(--ns-duration-fast) var(--ns-ease-out);
    }
    .ns-cuenta__patrones--activo {
      border-color: var(--ns-brand-border);
      background: var(--ns-brand-bg);
    }
    .ns-cuenta__patrones-textos {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }
    // Texto a la izquierda y el interruptor a la derecha.
    ns-switch {
      flex-direction: row-reverse;
      justify-content: space-between;
      width: 100%;
      ::ng-deep .ns-switch__texto {
        color: var(--ns-text);
        font-weight: 600;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CuentaDatosComponent {
  private readonly auth = inject(AuthService);
  private readonly cuentas = inject(CuentaService);
  private readonly toasts = inject(NsToastService);

  protected readonly email = () => this.auth.cuenta()?.email ?? '';
  private readonly fotos = inject(FotoPerfilService);
  protected readonly foto = this.fotos.foto;
  /** Las cuentas de administración llevan el logotipo, que no se cambia. */
  protected readonly esLogo = this.fotos.esLogo;
  protected readonly iniciales = computed(() => iniciales(this.auth.cuenta()?.nombre));
  private readonly dialogos = inject(NsDialogService);
  protected readonly unidades: NsOpcion<Unidades>[] = [{ valor: 'METRICO', etiqueta: 'Métrico' }];

  private readonly cuenta = this.auth.cuenta();
  protected readonly form = new FormGroup({
    nombre: new FormControl(this.cuenta?.nombre ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(80), noSoloEspacios()],
    }),
    unidades: new FormControl<Unidades>(
      { value: this.cuenta?.unidades ?? 'METRICO', disabled: true },
      { nonNullable: true },
    ),
    insightsActivos: new FormControl(this.cuenta?.insightsActivos ?? true, { nonNullable: true }),
  });

  /** Con cambios sin guardar (para el estado del pie y el botón). */
  private readonly eventos = toSignal(this.form.events);
  protected readonly sucio = computed(() => {
    this.eventos();
    return this.form.dirty;
  });
  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  protected readonly insightsActivos = computed(() => !!this.valores().insightsActivos);

  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected cambiarFoto(): void {
    this.dialogos.open(FotoPerfilDialogComponent, { titulo: 'Foto de perfil', size: 'sm' });
  }

  protected async guardar(): Promise<void> {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { nombre, unidades, insightsActivos } = this.form.getRawValue();
    this.enviando.set(true);
    this.error.set(null);
    try {
      const cuenta = await firstValueFrom(this.cuentas.actualizar({ nombre, unidades, insightsActivos }));
      this.form.reset({ nombre: cuenta.nombre, unidades: cuenta.unidades, insightsActivos: cuenta.insightsActivos });
      this.toasts.exito('Cambios guardados');
    } catch (e) {
      const error = aApiError(e);
      if (error.status === 400 && aplicarErroresServidor(this.form, error)) return;
      this.error.set(error.detalle);
    } finally {
      this.enviando.set(false);
    }
  }
}
