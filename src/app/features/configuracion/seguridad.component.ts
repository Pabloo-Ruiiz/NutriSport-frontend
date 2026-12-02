import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '@core/services/auth.service';
import { CuentaService } from '@core/services/cuenta.service';
import { aApiError } from '@core/util/api-error';
import { aplicarErroresServidor } from '@core/util/formularios';
import { PASSWORD_MAX, PASSWORD_MIN, coincideCon, contrasenaSegura } from '@core/util/validadores';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import { NsFormFieldComponent } from '@shared/ui/form/form-field.component';
import { NsInputDirective } from '@shared/ui/form/input.directive';
import { NsConfirmService } from '@shared/ui/overlay/confirm.service';
import { CampoPasswordComponent } from '../auth/componentes/campo-password.component';
import { PasswordStrengthComponent } from '../auth/componentes/password-strength.component';

/**
 * Configuración › Seguridad (DESIGN.md «Configuración»), tres tarjetas con la misma piel:
 * - Cambiar contraseña (con medidor y requisitos en vivo) → PUT /cuenta/password. El backend cierra
 *   todas las sesiones: sesión local cerrada, toast y /login.
 * - Cambiar email → PUT /cuenta/email: el mensaje genérico de la respuesta (§2.4).
 * - Cerrar sesión en todos los dispositivos → AuthService.logoutTodas() (lleva a /login).
 * La contraseña incorrecta llega como 400 VALIDACION en passwordActual o password (§11.4).
 */
@Component({
  selector: 'app-seguridad',
  imports: [
    ReactiveFormsModule,
    LucideDynamicIcon,
    NsAlertComponent,
    NsButtonComponent,
    NsFormFieldComponent,
    NsInputDirective,
    CampoPasswordComponent,
    PasswordStrengthComponent,
  ],
  template: `
    <header class="ns-seccion__cabecera">
      <span class="ns-bloque__icono" aria-hidden="true"><svg lucideIcon="lock" [size]="20"></svg></span>
      <div class="ns-bloque__titulos">
        <h2 class="ns-seccion__titulo">Seguridad</h2>
        <p class="ns-seccion__texto">Protege tu cuenta: contraseña, email de acceso y dispositivos conectados.</p>
      </div>
    </header>

    <!-- Contraseña -->
    <form class="ns-bloque" [formGroup]="formPassword" (ngSubmit)="cambiarPassword()" novalidate>
      <div class="ns-bloque__cabecera">
        <span class="ns-bloque__icono" aria-hidden="true"><svg lucideIcon="lock" [size]="20"></svg></span>
        <div class="ns-bloque__titulos">
          <h3 class="ns-bloque__titulo">Cambiar contraseña</h3>
          <p class="ns-bloque__texto">Al cambiarla se cerrarán todas tus sesiones y tendrás que volver a entrar.</p>
        </div>
      </div>
      <div class="ns-bloque__cuerpo">
        @if (errorPassword(); as error) {
          <ns-alert type="error">{{ error }}</ns-alert>
        }
        <ns-form-field label="Contraseña actual" obligatorio>
          <ns-campo-password formControlName="passwordActual" autocomplete="current-password" />
        </ns-form-field>
        <div class="ns-bloque__rejilla">
          <ns-form-field
            label="Nueva contraseña"
            hint="De 10 a 72 caracteres, con al menos una letra y un número."
            obligatorio
          >
            <ns-campo-password formControlName="nuevaPassword" autocomplete="new-password" />
          </ns-form-field>
          <ns-form-field label="Confirmar nueva contraseña" obligatorio>
            <ns-campo-password formControlName="confirmarPassword" autocomplete="new-password" />
          </ns-form-field>
        </div>
        <ns-password-strength [password]="nuevaPassword()" />
        <ul class="ns-requisitos" aria-label="Requisitos de la nueva contraseña">
          @for (r of requisitos(); track r.texto) {
            <li class="ns-requisitos__item" [class.ns-requisitos__item--ok]="r.ok">
              <svg [lucideIcon]="r.ok ? 'circle-check' : 'circle-dashed'" [size]="16" aria-hidden="true"></svg>
              {{ r.texto }}<span class="ns-sr-only">{{ r.ok ? ': cumplido' : ': pendiente' }}</span>
            </li>
          }
        </ul>
      </div>
      <footer class="ns-bloque__pie">
        <p class="ns-bloque__nota">Usa una contraseña que no utilices en otros sitios.</p>
        <button nsButton type="submit" icon="check" [loading]="enviandoPassword()">Cambiar contraseña</button>
      </footer>
    </form>

    <!-- Email -->
    <form class="ns-bloque" [formGroup]="formEmail" (ngSubmit)="cambiarEmail()" novalidate>
      <div class="ns-bloque__cabecera">
        <span class="ns-bloque__icono" aria-hidden="true"><svg lucideIcon="mail-check" [size]="20"></svg></span>
        <div class="ns-bloque__titulos">
          <h3 class="ns-bloque__titulo">Cambiar email</h3>
          <p class="ns-bloque__texto">Te enviaremos un enlace al email nuevo y el cambio se hará al abrirlo.</p>
        </div>
      </div>
      <div class="ns-bloque__cuerpo">
        <div class="ns-dato">
          <svg lucideIcon="user" [size]="18" aria-hidden="true"></svg>
          <span class="ns-dato__textos">
            Ahora usas
            <strong>{{ emailActual() }}</strong>
          </span>
        </div>
        @if (mensajeEmail(); as mensaje) {
          <ns-alert type="success" titulo="Revisa tu email">{{ mensaje }}</ns-alert>
        } @else if (errorEmail(); as error) {
          <ns-alert type="error">{{ error }}</ns-alert>
        }
        <div class="ns-bloque__rejilla">
          <ns-form-field label="Email nuevo" obligatorio>
            <input
              nsInput
              type="email"
              formControlName="nuevoEmail"
              autocomplete="email"
              inputmode="email"
              maxlength="254"
            />
          </ns-form-field>
          <ns-form-field label="Contraseña" hint="Para confirmar que eres tú." obligatorio>
            <ns-campo-password formControlName="password" autocomplete="current-password" />
          </ns-form-field>
        </div>
      </div>
      <footer class="ns-bloque__pie">
        <p class="ns-bloque__nota">Seguirás entrando con el email actual hasta que confirmes el nuevo.</p>
        <button nsButton type="submit" icon="send" [loading]="enviandoEmail()">Enviar enlace</button>
      </footer>
    </form>

    <!-- Sesiones -->
    <section class="ns-bloque" aria-labelledby="ns-sesiones-titulo">
      <div class="ns-bloque__cabecera">
        <span class="ns-bloque__icono" aria-hidden="true"><svg lucideIcon="log-out" [size]="20"></svg></span>
        <div class="ns-bloque__titulos">
          <h3 class="ns-bloque__titulo" id="ns-sesiones-titulo">Sesiones abiertas</h3>
          <p class="ns-bloque__texto">Útil si has usado un ordenador compartido o has perdido el móvil.</p>
        </div>
      </div>
      <div class="ns-bloque__cuerpo">
        <ul class="ns-sesiones" role="list">
          <li class="ns-dato">
            <svg lucideIcon="house" [size]="18" aria-hidden="true"></svg>
            <span class="ns-dato__textos">Este dispositivo<strong>Sesión actual</strong></span>
          </li>
          <li class="ns-dato">
            <svg lucideIcon="users" [size]="18" aria-hidden="true"></svg>
            <span class="ns-dato__textos">Otros dispositivos<strong>Donde hayas iniciado sesión</strong></span>
          </li>
        </ul>
        <p class="ns-bloque__nota">
          Cerrar todas las sesiones te desconecta de todos tus dispositivos, también de este: tendrás que volver a
          iniciar sesión.
        </p>
      </div>
      <footer class="ns-bloque__pie">
        <p class="ns-bloque__nota">Te pediremos confirmación antes de cerrarlas.</p>
        <button
          nsButton
          type="button"
          variant="secondary"
          icon="log-out"
          [loading]="cerrandoSesiones()"
          (click)="cerrarTodas()"
        >
          Cerrar sesión en todos los dispositivos
        </button>
      </footer>
    </section>
  `,
  styleUrls: ['./secciones.scss'],
  styles: `
    .ns-requisitos {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--ns-space-2);
      margin: 0;
      padding: 0;
      list-style: none;
      @media (max-width: 479.98px) {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .ns-requisitos__item {
      display: flex;
      align-items: center;
      gap: var(--ns-space-2);
      padding: var(--ns-space-2) var(--ns-space-3);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-md);
      color: var(--ns-text-tertiary);
      font: 500 0.8125rem/1.125rem var(--ns-font-body);
      transition:
        border-color var(--ns-duration-fast) var(--ns-ease-out),
        color var(--ns-duration-fast) var(--ns-ease-out);
      svg {
        flex-shrink: 0;
      }
    }
    .ns-requisitos__item--ok {
      border-color: var(--ns-brand-border);
      background: var(--ns-brand-bg);
      color: var(--ns-text);
      svg {
        color: var(--ns-brand);
      }
    }
    .ns-sesiones {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--ns-space-3);
      margin: 0;
      padding: 0;
      list-style: none;
      @media (max-width: 479.98px) {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeguridadComponent {
  private readonly auth = inject(AuthService);
  private readonly cuentas = inject(CuentaService);
  private readonly toasts = inject(NsToastService);
  private readonly confirmacion = inject(NsConfirmService);
  private readonly router = inject(Router);

  protected readonly emailActual = () => this.auth.cuenta()?.email ?? '';

  // ---- Contraseña
  private readonly nuevaPasswordControl = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, contrasenaSegura()],
  });
  protected readonly formPassword = new FormGroup({
    passwordActual: new FormControl('', { nonNullable: true, validators: Validators.required }),
    nuevaPassword: this.nuevaPasswordControl,
    confirmarPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, coincideCon(this.nuevaPasswordControl)],
    }),
  });
  protected readonly nuevaPassword = toSignal(this.nuevaPasswordControl.valueChanges, { initialValue: '' });
  private readonly confirmarPassword = toSignal(this.formPassword.controls.confirmarPassword.valueChanges, {
    initialValue: '',
  });
  /** Requisitos de la nueva contraseña, en vivo (los mismos que contrasenaSegura y coincideCon). */
  protected readonly requisitos = computed(() => {
    const p = this.nuevaPassword();
    return [
      {
        texto: `Entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres`,
        ok: p.length >= PASSWORD_MIN && p.length <= PASSWORD_MAX,
      },
      { texto: 'Al menos una letra', ok: /\p{L}/u.test(p) },
      { texto: 'Al menos un número', ok: /\p{Nd}/u.test(p) },
      { texto: 'Las dos contraseñas coinciden', ok: !!p && p === this.confirmarPassword() },
    ];
  });
  protected readonly enviandoPassword = signal(false);
  protected readonly errorPassword = signal<string | null>(null);

  // ---- Email
  protected readonly formEmail = new FormGroup({
    nuevoEmail: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(254)],
    }),
    password: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });
  protected readonly enviandoEmail = signal(false);
  protected readonly errorEmail = signal<string | null>(null);
  protected readonly mensajeEmail = signal<string | null>(null);

  protected readonly cerrandoSesiones = signal(false);

  constructor() {
    this.nuevaPasswordControl.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      const confirmar = this.formPassword.controls.confirmarPassword;
      if (confirmar.value) confirmar.updateValueAndValidity();
    });
  }

  protected async cambiarPassword(): Promise<void> {
    if (this.enviandoPassword()) return;
    if (this.formPassword.invalid) {
      this.formPassword.markAllAsTouched();
      return;
    }
    const { passwordActual, nuevaPassword } = this.formPassword.getRawValue();
    this.enviandoPassword.set(true);
    this.errorPassword.set(null);
    try {
      await firstValueFrom(this.cuentas.cambiarPassword({ passwordActual, nuevaPassword }));
      // CuentaService ya cierra la sesión local; se repite por si se llama desde otro sitio.
      this.auth.cerrarSesionLocal();
      this.toasts.exito('Contraseña cambiada', 'Inicia sesión con la nueva.');
      await this.router.navigateByUrl('/login');
    } catch (e) {
      const error = aApiError(e);
      if (error.status === 400 && aplicarErroresServidor(this.formPassword, error)) return;
      this.errorPassword.set(error.detalle);
    } finally {
      this.enviandoPassword.set(false);
    }
  }

  protected async cambiarEmail(): Promise<void> {
    if (this.enviandoEmail()) return;
    this.mensajeEmail.set(null);
    if (this.formEmail.invalid) {
      this.formEmail.markAllAsTouched();
      return;
    }
    const { nuevoEmail, password } = this.formEmail.getRawValue();
    this.enviandoEmail.set(true);
    this.errorEmail.set(null);
    try {
      const respuesta = await firstValueFrom(this.cuentas.cambiarEmail({ nuevoEmail, password }));
      this.mensajeEmail.set(respuesta.mensaje);
      this.formEmail.reset();
    } catch (e) {
      const error = aApiError(e);
      if (error.status === 400 && aplicarErroresServidor(this.formEmail, error)) return;
      this.errorEmail.set(error.detalle);
    } finally {
      this.enviandoEmail.set(false);
    }
  }

  protected async cerrarTodas(): Promise<void> {
    const confirmado = await this.confirmacion.confirmar({
      titulo: '¿Cerrar sesión en todos los dispositivos?',
      mensaje: 'Tendrás que volver a iniciar sesión en cada dispositivo, también en este.',
      consecuencias: [
        'Se cerrará la sesión en todos tus dispositivos, también en este.',
        'Irás a la pantalla de inicio de sesión.',
        'Tus datos no cambian: solo tienes que volver a entrar.',
      ],
      textoConfirmar: 'Cerrar todas las sesiones',
    });
    if (!confirmado) return;
    this.cerrandoSesiones.set(true);
    try {
      const confirmadoPorServidor = await this.auth.logoutTodas();
      if (!confirmadoPorServidor) {
        this.toasts.info('Sesión cerrada en este dispositivo', 'No hemos podido confirmar el cierre en los demás.');
      }
    } finally {
      this.cerrandoSesiones.set(false);
    }
  }
}
