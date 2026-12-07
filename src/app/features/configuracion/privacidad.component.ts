import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '@core/services/auth.service';
import { FotoPerfilService } from '@core/services/foto-perfil.service';
import { CuentaService } from '@core/services/cuenta.service';
import { aApiError } from '@core/util/api-error';
import { descargarBlob } from '@core/util/descarga';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsBadgeComponent } from '@shared/ui/feedback/badge.component';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import { NsCheckboxComponent } from '@shared/ui/form/checkbox.component';
import { NsConfirmService } from '@shared/ui/overlay/confirm.service';
import { ReenviarVerificacionComponent } from '../auth/componentes/reenviar-verificacion.component';
import { TextoDatosSaludComponent } from '../auth/componentes/texto-datos-salud.component';

/** Lo que incluye GET /cuenta/exportacion (RGPD art. 20). */
const CONTENIDO_EXPORTACION = [
  'Tu cuenta y tus consentimientos',
  'Tu perfil, preferencias y objetivos',
  'Tus comidas, entrenamientos y pesajes',
  'Tus menús, listas de la compra y recetas favoritas',
  'Tus conversaciones con el asistente',
  'Tus análisis de fotos (sin las imágenes) e insights',
];

/**
 * Configuración › Privacidad y datos (DESIGN.md «Configuración», NutriSport_API.md §4). Acceso
 * destacado a la política de privacidad y tres tarjetas con la misma piel:
 * - Consentimiento de datos de salud: estado, qué se trata y qué va al proveedor de IA, revocar
 *   (con confirmación) o volver a darlo.
 * - Exportar mis datos (§7.6): qué incluye, descarga del JSON y, sin el email verificado, el aviso
 *   con "Reenviar". No depende del consentimiento: se puede exportar aunque esté revocado.
 * - Zona de peligro: eliminar la cuenta (contraseña y, opcionalmente, borrado inmediato).
 */
@Component({
  selector: 'app-privacidad',
  imports: [
    ReactiveFormsModule,
    LucideDynamicIcon,
    NsAlertComponent,
    NsBadgeComponent,
    NsButtonComponent,
    NsCheckboxComponent,
    ReenviarVerificacionComponent,
    TextoDatosSaludComponent,
  ],
  template: `
    <header class="ns-seccion__cabecera">
      <span class="ns-bloque__icono" aria-hidden="true"><svg lucideIcon="shield-check" [size]="20"></svg></span>
      <div class="ns-bloque__titulos">
        <h2 class="ns-seccion__titulo">Privacidad y datos</h2>
        <p class="ns-seccion__texto">Tú decides qué tratamos, puedes llevarte tus datos y eliminar tu cuenta.</p>
      </div>
    </header>

    <!-- Política de privacidad, destacada -->
    <a class="ns-politica" href="/politica-de-privacidad" target="_blank" rel="noopener">
      <span class="ns-bloque__icono" aria-hidden="true"><svg lucideIcon="library" [size]="20"></svg></span>
      <span class="ns-bloque__titulos">
        <span class="ns-bloque__titulo">Política de privacidad</span>
        <span class="ns-bloque__texto"
          >Qué datos tratamos, para qué, durante cuánto tiempo y cómo ejercer tus derechos.</span
        >
      </span>
      <span class="ns-politica__accion">
        Leer<span class="ns-sr-only"> la política de privacidad (se abre en una pestaña nueva)</span>
        <svg lucideIcon="chevron-right" [size]="16" aria-hidden="true"></svg>
      </span>
    </a>

    <!-- Consentimiento -->
    <section class="ns-bloque" aria-labelledby="ns-consentimiento-titulo">
      <div class="ns-bloque__cabecera">
        <span class="ns-bloque__icono" aria-hidden="true"><svg lucideIcon="badge-check" [size]="20"></svg></span>
        <div class="ns-bloque__titulos">
          <h3 class="ns-bloque__titulo" id="ns-consentimiento-titulo">Consentimiento de datos de salud</h3>
          <p class="ns-bloque__texto">Lo necesitamos para calcular tus objetivos y registrar lo que comes.</p>
        </div>
        @if (vigente()) {
          <ns-badge variant="success" icon="circle-check">Vigente</ns-badge>
        } @else {
          <ns-badge variant="warning" icon="triangle-exclamation-point">Revocado</ns-badge>
        }
      </div>
      <div class="ns-bloque__cuerpo">
        @if (!vigente()) {
          <ns-alert type="warning" titulo="Funciones en pausa">
            Tu perfil, tus comidas, los análisis de fotos, tus entrenamientos y el seguimiento están bloqueados. Tus
            datos siguen guardados.
          </ns-alert>
        }
        <app-texto-datos-salud class="ns-salud" [nivelTitulos]="4" sinRevocar />
      </div>
      <footer class="ns-bloque__pie">
        <p class="ns-bloque__nota">
          {{
            vigente()
              ? 'Puedes retirarlo cuando quieras; tus datos no se borran.'
              : 'Vuelve a darlo para usar de nuevo todas las funciones.'
          }}
        </p>
        @if (vigente()) {
          <button nsButton type="button" variant="secondary" [loading]="cambiandoConsentimiento()" (click)="revocar()">
            Revocar consentimiento
          </button>
        } @else {
          <button
            nsButton
            type="button"
            icon="shield-check"
            [loading]="cambiandoConsentimiento()"
            (click)="darConsentimiento()"
          >
            Volver a dar el consentimiento
          </button>
        }
      </footer>
    </section>

    <!-- Exportar -->
    <section class="ns-bloque" aria-labelledby="ns-exportar-titulo">
      <div class="ns-bloque__cabecera">
        <span class="ns-bloque__icono" aria-hidden="true"><svg lucideIcon="download" [size]="20"></svg></span>
        <div class="ns-bloque__titulos">
          <h3 class="ns-bloque__titulo" id="ns-exportar-titulo">Exportar mis datos</h3>
          <p class="ns-bloque__texto">
            Descarga un archivo JSON con todos tus datos de NutriSport. Puedes hacerlo aunque hayas revocado el
            consentimiento. Incluye:
          </p>
        </div>
      </div>
      <div class="ns-bloque__cuerpo">
        <ul class="ns-exportar" role="list">
          @for (elemento of contenidoExportacion; track elemento) {
            <li><svg lucideIcon="circle-check" [size]="16" aria-hidden="true"></svg>{{ elemento }}</li>
          }
        </ul>
        <p class="ns-bloque__nota">
          <svg lucideIcon="lock" [size]="12" aria-hidden="true"></svg>
          Nunca incluye tu contraseña ni tus tokens de sesión.
        </p>
        @if (!emailVerificado()) {
          <ns-alert type="info" titulo="Verifica tu email">
            Para exportar tus datos tienes que verificar tu email. Abre el enlace que te enviamos o pide uno nuevo.
          </ns-alert>
          <app-reenviar-verificacion [email]="email()" textoBoton="Reenviar" />
        } @else if (errorExportar(); as error) {
          <ns-alert type="error">{{ error }}</ns-alert>
        }
      </div>
      <footer class="ns-bloque__pie">
        <p class="ns-bloque__nota">Derecho de portabilidad (RGPD, art. 20).</p>
        <button
          nsButton
          type="button"
          icon="download"
          [loading]="exportando()"
          [disabled]="!emailVerificado()"
          (click)="exportar()"
        >
          Exportar mis datos
        </button>
      </footer>
    </section>

    <!-- Zona de peligro -->
    <section class="ns-bloque ns-bloque--peligro" aria-labelledby="ns-peligro-titulo">
      <div class="ns-bloque__cabecera">
        <span class="ns-bloque__icono" aria-hidden="true">
          <svg lucideIcon="triangle-exclamation-point" [size]="20"></svg>
        </span>
        <div class="ns-bloque__titulos">
          <h3 class="ns-bloque__titulo" id="ns-peligro-titulo">Zona de peligro</h3>
          <p class="ns-bloque__texto">Eliminar tu cuenta es definitivo una vez se borran los datos.</p>
        </div>
      </div>
      <div class="ns-bloque__cuerpo">
        <ul class="ns-peligro" role="list">
          <li>
            <svg lucideIcon="trash" [size]="16" aria-hidden="true"></svg>Se borran tu perfil, tus comidas, tus fotos,
            tus entrenamientos y tu historial.
          </li>
          <li><svg lucideIcon="log-out" [size]="16" aria-hidden="true"></svg>Se cerrarán todas tus sesiones.</li>
          <li>
            <svg lucideIcon="download" [size]="16" aria-hidden="true"></svg>Si quieres conservar tus datos, expórtalos
            antes.
          </li>
        </ul>
        @if (errorEliminar(); as error) {
          <ns-alert type="error">{{ error }}</ns-alert>
        }
        <div class="ns-peligro__opcion">
          <ns-checkbox [formControl]="inmediata"
            >Borrar todo inmediatamente (si no, se borra a los 30 días)</ns-checkbox
          >
        </div>
      </div>
      <footer class="ns-bloque__pie">
        <p class="ns-bloque__nota">Te pediremos tu contraseña para confirmarlo.</p>
        <button nsButton type="button" variant="danger" icon="trash" [loading]="eliminando()" (click)="eliminar()">
          Eliminar mi cuenta
        </button>
      </footer>
    </section>
  `,
  styleUrls: ['./secciones.scss'],
  styles: `
    .ns-politica {
      display: flex;
      align-items: center;
      gap: var(--ns-space-3);
      padding: var(--ns-space-4) var(--ns-space-5);
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-xl);
      background: linear-gradient(90deg, var(--ns-brand-bg), transparent 80%), var(--ns-surface-tinted);
      color: inherit;
      text-decoration: none;
      transition: border-color var(--ns-duration-fast) var(--ns-ease-out);
      &:hover {
        border-color: var(--ns-brand);
      }
      &:focus-visible {
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: 2px;
      }
    }
    .ns-politica__accion {
      display: inline-flex;
      flex-shrink: 0;
      align-items: center;
      gap: 4px;
      color: var(--ns-brand);
      font: 700 0.875rem/1 var(--ns-font-body);
    }
    .ns-exportar,
    .ns-peligro {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--ns-space-2);
      margin: 0;
      padding: 0;
      list-style: none;
      li {
        display: flex;
        align-items: flex-start;
        gap: var(--ns-space-2);
        padding: var(--ns-space-2) var(--ns-space-3);
        border: 1px solid var(--ns-border-tinted);
        border-radius: var(--ns-radius-md);
        background: rgba(9, 34, 23, 0.5);
        color: var(--ns-text-secondary);
        font-size: 0.8125rem;
        line-height: 1.25rem;
      }
      svg {
        flex-shrink: 0;
        margin-top: 2px;
        color: var(--ns-brand);
      }
      @media (max-width: 479.98px) {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .ns-peligro {
      grid-template-columns: minmax(0, 1fr);
      li {
        border-color: var(--ns-error-border);
        background: var(--ns-error-bg);
        color: var(--ns-text);
      }
      svg {
        color: var(--ns-error);
      }
    }
    .ns-peligro__opcion {
      padding: var(--ns-space-3) var(--ns-space-4);
      border: 1px dashed var(--ns-error-border);
      border-radius: var(--ns-radius-lg);
    }
    .ns-bloque__nota svg {
      vertical-align: -1px;
      color: var(--ns-brand);
    }
    // Texto del consentimiento: categorías en tarjetas 2 × 2 y lo que va a la IA destacado.
    .ns-salud ::ng-deep {
      .ns-salud__categorias {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--ns-space-2);
        @media (max-width: 479.98px) {
          grid-template-columns: minmax(0, 1fr);
        }
      }
      .ns-salud__categoria {
        padding: var(--ns-space-3);
        border: 1px solid var(--ns-border-tinted);
        border-radius: var(--ns-radius-lg);
        background: rgba(9, 34, 23, 0.5);
      }
      .ns-salud__ia {
        padding: var(--ns-space-4);
        border: 1px solid var(--ns-brand-border);
        border-radius: var(--ns-radius-lg);
        background: var(--ns-brand-bg);
      }
      .ns-salud__pie {
        display: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrivacidadComponent {
  private readonly auth = inject(AuthService);
  private readonly cuentas = inject(CuentaService);
  private readonly confirmacion = inject(NsConfirmService);
  private readonly toasts = inject(NsToastService);
  private readonly router = inject(Router);
  private readonly fotos = inject(FotoPerfilService);

  protected readonly vigente = computed(() => this.auth.consentimientoVigente());
  protected readonly cambiandoConsentimiento = signal(false);

  protected readonly contenidoExportacion = CONTENIDO_EXPORTACION;
  protected readonly emailVerificado = this.auth.emailVerificado;
  protected readonly email = computed(() => this.auth.cuenta()?.email ?? null);
  protected readonly exportando = signal(false);
  protected readonly errorExportar = signal<string | null>(null);

  protected readonly inmediata = new FormControl(false, { nonNullable: true });
  protected readonly eliminando = signal(false);
  protected readonly errorEliminar = signal<string | null>(null);

  protected async revocar(): Promise<void> {
    const confirmado = await this.confirmacion.confirmar({
      titulo: '¿Revocar el consentimiento?',
      mensaje:
        'Se bloquearán tu perfil, tus comidas, los análisis de fotos, tus entrenamientos y el seguimiento hasta que ' +
        'vuelvas a darlo. Tus datos no se borran.',
      textoConfirmar: 'Revocar consentimiento',
      peligro: true,
      consecuencias: [
        'No podrás registrar comidas, analizar fotos, registrar entrenamientos ni ver tu seguimiento.',
        'Tu perfil y tus objetivos quedarán en pausa.',
        'Tus datos siguen guardados: podrás volver a darlo cuando quieras y todo seguirá ahí.',
      ],
    });
    if (!confirmado) return;
    await this.cambiarConsentimiento(
      () => this.cuentas.revocarConsentimiento(),
      'Consentimiento revocado',
      'Tus datos de salud quedan bloqueados.',
    );
  }

  protected async darConsentimiento(): Promise<void> {
    await this.cambiarConsentimiento(
      () => this.cuentas.darConsentimiento(),
      'Consentimiento restaurado',
      'Ya puedes volver a usar todas las funciones.',
    );
  }

  private async cambiarConsentimiento(
    peticion: () => ReturnType<CuentaService['darConsentimiento']>,
    titulo: string,
    mensaje: string,
  ): Promise<void> {
    this.cambiandoConsentimiento.set(true);
    try {
      await firstValueFrom(peticion());
      this.toasts.exito(titulo, mensaje);
    } catch (e) {
      this.toasts.error('No hemos podido cambiar el consentimiento', aApiError(e).detalle);
    } finally {
      this.cambiandoConsentimiento.set(false);
    }
  }

  protected async exportar(): Promise<void> {
    if (this.exportando() || !this.emailVerificado()) return;
    this.exportando.set(true);
    this.errorExportar.set(null);
    try {
      const { blob, nombre } = await firstValueFrom(this.cuentas.exportar());
      descargarBlob(blob, nombre);
      this.toasts.exito('Datos exportados', `Se ha descargado ${nombre}.`);
    } catch (e) {
      const error = aApiError(e);
      const cuenta = this.auth.cuenta();
      if (error.esCodigo('EMAIL_NO_VERIFICADO') && cuenta) {
        // La cuenta en memoria estaba desfasada: se muestra el aviso con "Reenviar".
        this.auth.actualizarCuenta({ ...cuenta, emailVerificado: false });
      } else {
        this.errorExportar.set(error.detalle);
      }
    } finally {
      this.exportando.set(false);
    }
  }

  protected async eliminar(): Promise<void> {
    if (this.eliminando()) return;
    const inmediata = this.inmediata.value;
    this.errorEliminar.set(null);
    const password = await this.confirmacion.confirmar({
      titulo: '¿Eliminar tu cuenta?',
      mensaje: inmediata
        ? 'Se borrarán ahora mismo tu perfil, tus comidas, tus fotos, tus entrenamientos y tu historial. No se puede deshacer.'
        : 'Tu cuenta quedará desactivada y se borrará del todo dentro de 30 días, con tu perfil, tus comidas, tus fotos y tu historial.',
      textoConfirmar: 'Eliminar mi cuenta',
      peligro: true,
      pedirPassword: true,
      consecuencias: inmediata
        ? ['Se borran ahora todos tus datos y fotos.', 'Se cierran todas tus sesiones.', 'No se puede deshacer.']
        : [
            'Tu cuenta se desactiva ahora y se cierran todas tus sesiones.',
            'Dentro de 30 días se borran todos tus datos y fotos.',
            'Si quieres conservarlos, expórtalos antes.',
          ],
    });
    if (!password) return;

    this.eliminando.set(true);
    try {
      // CuentaService.eliminar() envía { password, inmediata } y cierra la sesión local.
      const id = this.auth.cuenta()?.id;
      await firstValueFrom(this.cuentas.eliminar({ password, inmediata }));
      // El servidor borra la foto de perfil con la cuenta; aquí, la posible copia antigua del navegador.
      this.fotos.olvidarLocal(id);
      this.auth.cerrarSesionLocal();
      this.toasts.exito(
        'Cuenta eliminada',
        inmediata ? 'Hemos borrado todos tus datos.' : 'Se borrará del todo dentro de 30 días.',
      );
      await this.router.navigateByUrl('/login');
    } catch (e) {
      const error = aApiError(e);
      // La contraseña incorrecta llega como 400 en el campo password (§11.4); el diálogo ya se ha cerrado.
      this.errorEliminar.set(error.erroresDe('password')[0]?.mensaje ?? error.detalle);
    } finally {
      this.eliminando.set(false);
    }
  }
}
