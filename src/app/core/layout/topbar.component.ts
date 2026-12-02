import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import type { ConnectedPosition } from '@angular/cdk/overlay';
import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';

import { NsBadgeComponent } from '@shared/ui/feedback/badge.component';
import { AuthService } from '../services/auth.service';
import { FotoPerfilService } from '../services/foto-perfil.service';
import { ResumenCuentaComponent } from './resumen-cuenta.component';
import { CerrarSesionService } from './cerrar-sesion.service';
import { LogoComponent } from './logo.component';
import { ADMINISTRACION, CONFIGURACION, MI_PERFIL, MOVIL_CABECERA, MOVIL_MAS, iniciales } from './navegacion';

/**
 * Cabecera (DESIGN.md §5.8): sticky, superficie de marca con borde inferior.
 *
 * - Ordenador y tableta: título de la página, badge "Admin" (zona de administración), acceso
 *   rápido (botón con icono de cámara: Foto del plato y Escanear código) y menú del usuario
 *   (Perfil, Configuración); «Cerrar sesión» está en la barra lateral.
 * - Móvil (zona del deportista): «+» (Planificador, Lista de compra, Crear alimento) · Recetas ·
 *   logotipo centrado · Asistente IA · Configuración (menú con Configuración, Administración si es
 *   ADMIN y Cerrar sesión). El título de la página queda como h1 solo para lectores de pantalla.
 * - Móvil en la zona de administración: isotipo, título y avatar, que abre el drawer (`abrirMenu`).
 */
@Component({
  selector: 'ns-topbar',
  imports: [
    CdkMenu,
    CdkMenuItem,
    CdkMenuTrigger,
    RouterLink,
    LucideDynamicIcon,
    NsBadgeComponent,
    LogoComponent,
    ResumenCuentaComponent,
  ],
  template: `
    @if (movil() && !admin()) {
      <h1 class="ns-sr-only">{{ titulo() }}</h1>
      <div class="ns-topbar__lado">
        <button
          type="button"
          class="ns-topbar__icono ns-topbar__icono--mas"
          aria-label="Crear y planificar"
          [cdkMenuTriggerFor]="menuMas"
        >
          <svg lucideIcon="plus" [size]="22" aria-hidden="true"></svg>
        </button>
        @for (e of cabecera.izquierda; track e.ruta) {
          <a class="ns-topbar__icono" [routerLink]="e.ruta" [attr.aria-label]="e.etiqueta">
            <svg [lucideIcon]="e.icono" [size]="22" aria-hidden="true"></svg>
          </a>
        }
      </div>
      <a class="ns-topbar__marca" routerLink="/inicio" aria-label="NutriSport AI, ir al inicio">
        <ns-logo negativo [tamano]="28" />
      </a>
      <div class="ns-topbar__lado ns-topbar__lado--derecha">
        @for (e of cabecera.derecha; track e.ruta) {
          <a class="ns-topbar__icono" [routerLink]="e.ruta" [attr.aria-label]="e.etiqueta">
            <svg [lucideIcon]="e.icono" [size]="22" aria-hidden="true"></svg>
          </a>
        }
        <button
          type="button"
          class="ns-topbar__icono"
          [attr.aria-label]="configuracion.etiqueta"
          [cdkMenuTriggerFor]="menuAjustes"
        >
          <svg [lucideIcon]="configuracion.icono" [size]="22" aria-hidden="true"></svg>
        </button>
      </div>
    } @else {
      @if (movil()) {
        <ns-logo soloIsotipo [tamano]="28" />
      }
      <h1 class="ns-topbar__titulo">{{ titulo() }}</h1>
      @if (admin()) {
        <ns-badge class="ns-topbar__admin" icon="shield-check">Admin</ns-badge>
      }
      <span class="ns-topbar__hueco"></span>

      @if (movil()) {
        <button
          type="button"
          class="ns-topbar__avatar-boton"
          aria-label="Más: secciones y cuenta"
          aria-haspopup="dialog"
          (click)="abrirMenu.emit()"
        >
          <span class="ns-topbar__avatar" aria-hidden="true">
            @if (foto(); as f) {
              <img class="ns-avatar-foto" [src]="f" alt="" />
            } @else {
              {{ avatar() }}
            }
          </span>
        </button>
      } @else {
        <button
          type="button"
          class="ns-topbar__usuario"
          [cdkMenuTriggerFor]="menuUsuario"
          [cdkMenuPosition]="posicionMenu"
          [attr.aria-label]="'Menú de ' + (cuenta()?.nombre ?? 'usuario')"
        >
          <span class="ns-topbar__avatar ns-topbar__avatar--usuario" aria-hidden="true">
            @if (foto(); as f) {
              <img class="ns-avatar-foto" [src]="f" alt="" />
            } @else {
              {{ avatar() }}
            }
          </span>
          @if (cuenta(); as cuenta) {
            <span class="ns-topbar__nombre" aria-hidden="true">{{ cuenta.nombre }}</span>
          }
          <span class="ns-topbar__chevron-caja" aria-hidden="true">
            <svg class="ns-topbar__chevron" lucideIcon="chevron-down" [size]="16"></svg>
          </span>
        </button>
      }
    }

    <ng-template #menuUsuario>
      <div class="ns-menu ns-menu--usuario" cdkMenu>
        @if (cuenta(); as cuenta) {
          <app-resumen-cuenta
            [nombre]="cuenta.nombre"
            [email]="cuenta.email"
            [verificado]="cuenta.emailVerificado !== false"
            [foto]="foto()"
            [iniciales]="avatar()"
          />
        }
        <a class="ns-menu__item ns-menu__item--detalle" cdkMenuItem [routerLink]="miPerfil.ruta">
          <span class="ns-menu__icono" aria-hidden="true"><svg [lucideIcon]="miPerfil.icono" [size]="18"></svg></span>
          <span class="ns-menu__textos">
            <span class="ns-menu__etiqueta">{{ miPerfil.etiqueta }}</span>
            <span class="ns-menu__descripcion">Datos físicos, deporte y objetivos</span>
          </span>
          <svg class="ns-menu__flecha" lucideIcon="chevron-right" [size]="16" aria-hidden="true"></svg>
        </a>
        <a class="ns-menu__item ns-menu__item--detalle" cdkMenuItem [routerLink]="configuracion.ruta">
          <span class="ns-menu__icono" aria-hidden="true"
            ><svg [lucideIcon]="configuracion.icono" [size]="18"></svg
          ></span>
          <span class="ns-menu__textos">
            <span class="ns-menu__etiqueta">{{ configuracion.etiqueta }}</span>
            <span class="ns-menu__descripcion">Cuenta, seguridad y privacidad</span>
          </span>
          <svg class="ns-menu__flecha" lucideIcon="chevron-right" [size]="16" aria-hidden="true"></svg>
        </a>
      </div>
    </ng-template>

    <ng-template #menuMas>
      <div class="ns-menu" cdkMenu>
        @for (e of mas; track e.etiqueta) {
          <a class="ns-menu__item" cdkMenuItem [routerLink]="e.ruta" [queryParams]="e.query">
            <svg [lucideIcon]="e.icono" [size]="18" aria-hidden="true"></svg>
            {{ e.etiqueta }}
          </a>
        }
      </div>
    </ng-template>

    <ng-template #menuAjustes>
      <div class="ns-menu" cdkMenu>
        @if (cuenta(); as cuenta) {
          <div class="ns-menu__cabecera">
            <span class="ns-menu__nombre">{{ cuenta.nombre }}</span>
            <span class="ns-menu__email">{{ cuenta.email }}</span>
          </div>
        }
        <a class="ns-menu__item" cdkMenuItem [routerLink]="configuracion.ruta">
          <svg [lucideIcon]="configuracion.icono" [size]="18" aria-hidden="true"></svg>
          {{ configuracion.etiqueta }}
        </a>
        @if (esAdmin()) {
          <a class="ns-menu__item" cdkMenuItem [routerLink]="administracion.ruta">
            <svg [lucideIcon]="administracion.icono" [size]="18" aria-hidden="true"></svg>
            {{ administracion.etiqueta }}
          </a>
        }
        <hr class="ns-menu__separador" />
        <button
          type="button"
          class="ns-menu__item ns-menu__item--salir"
          cdkMenuItem
          (cdkMenuItemTriggered)="cerrarSesion()"
        >
          <svg lucideIcon="log-out" [size]="18" aria-hidden="true"></svg>
          Cerrar sesión
        </button>
      </div>
    </ng-template>
  `,
  styleUrl: './topbar.component.scss',
  host: {
    class: 'ns-topbar',
    '[class.ns-topbar--movil]': 'movil()',
    '[class.ns-topbar--movil-deportista]': 'movil() && !admin()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TopbarComponent {
  readonly titulo = input('');
  /** Zona de administración: muestra el badge "Admin". */
  readonly admin = input(false, { transform: booleanAttribute });
  /** Versión móvil. */
  readonly movil = input(false, { transform: booleanAttribute });

  /** Móvil en la zona de administración: el avatar pide abrir el drawer. */
  readonly abrirMenu = output<void>();

  private readonly auth = inject(AuthService);
  private readonly salida = inject(CerrarSesionService);
  protected readonly foto = inject(FotoPerfilService).foto;
  protected readonly cuenta = this.auth.cuenta;
  protected readonly esAdmin = this.auth.esAdmin;
  protected readonly avatar = computed(() => iniciales(this.cuenta()?.nombre));
  protected readonly mas = MOVIL_MAS;
  protected readonly cabecera = MOVIL_CABECERA;
  protected readonly miPerfil = MI_PERFIL;
  protected readonly configuracion = CONFIGURACION;
  protected readonly administracion = ADMINISTRACION;
  /** Los menús de la cabecera se abren alineados a la derecha del botón, hacia abajo. */
  protected readonly posicionMenu: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top' },
  ];

  protected cerrarSesion(): void {
    void this.salida.cerrarSesion();
  }
}
