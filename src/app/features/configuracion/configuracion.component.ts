import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { filter, map } from 'rxjs';

import { LayoutService } from '@core/layout/layout.service';
import { iniciales } from '@core/layout/navegacion';
import { AuthService } from '@core/services/auth.service';
import { FotoPerfilService } from '@core/services/foto-perfil.service';

interface Seccion {
  ruta: string;
  etiqueta: string;
  descripcion: string;
  icono: string;
}

export const SECCIONES_CONFIGURACION: readonly Seccion[] = [
  { ruta: 'cuenta', etiqueta: 'Cuenta', descripcion: 'Nombre, unidades y patrones detectados', icono: 'user' },
  { ruta: 'seguridad', etiqueta: 'Seguridad', descripcion: 'Contraseña, email y sesiones', icono: 'lock' },
  {
    ruta: 'privacidad',
    etiqueta: 'Privacidad y datos',
    descripcion: 'Consentimiento, exportación y cuenta',
    icono: 'shield-check',
  },
  {
    ruta: 'uso-ia',
    etiqueta: 'Uso de IA',
    descripcion: 'Límites diarios y requisitos',
    icono: 'sparkles',
  },
];

/**
 * Configuración (DESIGN.md «Configuración»): cabecera de marca común a las cuatro secciones (avatar,
 * nombre, email y su estado) y, en tablet y escritorio, el menú lateral en una tarjeta con la
 * sección activa en verde. En móvil, /configuracion es la lista de secciones (con la cabecera) y
 * cada una se abre en su propia pantalla con "Volver a Configuración".
 */
@Component({
  selector: 'app-configuracion',
  imports: [NgTemplateOutlet, RouterOutlet, RouterLink, RouterLinkActive, LucideDynamicIcon],
  template: `
    <ng-template #cabecera>
      <header class="ns-config__hero">
        <img class="ns-config__marca" src="marca/logo-watermark.svg" alt="" aria-hidden="true" />
        <span class="ns-config__avatar" aria-hidden="true">
          @if (foto(); as f) {
            <img class="ns-avatar-foto" [src]="f" alt="" />
          } @else {
            {{ avatar() }}
          }
        </span>
        <div class="ns-config__hero-textos">
          <p class="ns-config__overline">
            <svg lucideIcon="settings" [size]="14" aria-hidden="true"></svg>
            Configuración
          </p>
          <h2 class="ns-config__titulo">Ajustes de tu cuenta</h2>
          <p class="ns-config__cuenta">
            <span class="ns-config__email">{{ email() }}</span>
            @if (verificado()) {
              <span class="ns-config__estado"
                ><svg lucideIcon="circle-check" [size]="14" aria-hidden="true"></svg>Email verificado</span
              >
            } @else {
              <span class="ns-config__estado ns-config__estado--aviso"
                ><svg lucideIcon="triangle-exclamation-point" [size]="14" aria-hidden="true"></svg>Email sin
                verificar</span
              >
            }
          </p>
        </div>
      </header>
    </ng-template>

    @if (layout.esMovil()) {
      @if (enIndice()) {
        <ng-container [ngTemplateOutlet]="cabecera" />
        <nav aria-label="Secciones de configuración">
          <ul class="ns-config__lista" role="list">
            @for (s of secciones; track s.ruta) {
              <li>
                <a class="ns-config__fila" [routerLink]="s.ruta">
                  <span class="ns-config__icono" aria-hidden="true"
                    ><svg [lucideIcon]="s.icono" [size]="20"></svg
                  ></span>
                  <span class="ns-config__textos">
                    <span class="ns-config__etiqueta">{{ s.etiqueta }}</span>
                    <span class="ns-config__descripcion">{{ s.descripcion }}</span>
                  </span>
                  <svg class="ns-config__flecha" lucideIcon="chevron-right" [size]="18" aria-hidden="true"></svg>
                </a>
              </li>
            }
          </ul>
        </nav>
      } @else {
        <a class="ns-config__volver" routerLink="/configuracion">
          <svg lucideIcon="chevron-left" [size]="18" aria-hidden="true"></svg>
          Volver a Configuración
        </a>
      }
      <router-outlet />
    } @else {
      <ng-container [ngTemplateOutlet]="cabecera" />
      <div class="ns-config">
        <nav class="ns-config__nav" aria-label="Secciones de configuración">
          <ul class="ns-config__menu" role="list">
            @for (s of secciones; track s.ruta) {
              <li>
                <a
                  class="ns-config__enlace"
                  [routerLink]="s.ruta"
                  routerLinkActive="ns-config__enlace--activo"
                  ariaCurrentWhenActive="page"
                >
                  <span class="ns-config__icono" aria-hidden="true"
                    ><svg [lucideIcon]="s.icono" [size]="18"></svg
                  ></span>
                  <span class="ns-config__textos">
                    <span class="ns-config__etiqueta">{{ s.etiqueta }}</span>
                    <span class="ns-config__descripcion">{{ s.descripcion }}</span>
                  </span>
                </a>
              </li>
            }
          </ul>
        </nav>
        <div class="ns-config__contenido"><router-outlet /></div>
      </div>
    }
  `,
  styleUrl: './configuracion.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfiguracionComponent {
  protected readonly layout = inject(LayoutService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  protected readonly secciones = SECCIONES_CONFIGURACION;
  protected readonly foto = inject(FotoPerfilService).foto;
  protected readonly avatar = computed(() => iniciales(this.auth.cuenta()?.nombre));
  protected readonly email = computed(() => this.auth.cuenta()?.email ?? '');
  protected readonly verificado = computed(() => this.auth.cuenta()?.emailVerificado !== false);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );
  /** En /configuracion sin sección (solo ocurre en móvil). */
  protected readonly enIndice = computed(() => this.url().split(/[?#]/)[0].replace(/\/$/, '') === '/configuracion');
}
