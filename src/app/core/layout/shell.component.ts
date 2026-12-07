import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { AuthService } from '../services/auth.service';
import { AvisoCuentaComponent } from './aviso-cuenta.component';
import { BottomNavComponent } from './bottom-nav.component';
import { LayoutService } from './layout.service';
import { RUTA_INICIO_ADMIN, gruposVisibles } from './navegacion';
import { SidebarComponent } from './sidebar.component';
import { tituloPagina } from './titulo-pagina';
import { TopbarComponent } from './topbar.component';

export type ModoShell = 'deportista' | 'admin';

/**
 * Estructura de la aplicación con sesión (DESIGN.md §6.1, §6.3, §6.4 y §9.6).
 *
 * - Escritorio (≥ 1024 px): barra lateral de 248 px fija (con «Cerrar sesión» abajo) + cabecera
 *   sticky con el menú del usuario + contenido.
 * - Tableta (768–1023 px): barra lateral colapsada a 72 px, solo iconos.
 * - Móvil (< 768 px): sin barra lateral; cabecera con el logotipo centrado y barra inferior fija.
 * - Detrás del contenido, el isotipo como marca de agua muy tenue.
 *
 * Navegación del administrador (rol ADMIN, o `modo="admin"` desde AdminLayoutComponent): solo
 * Inicio · Usuarios · Catálogo · Asistente IA, sin los apartados de nutrición y deporte; franja
 * verde de 3 px arriba y distintivo "Admin". En móvil, cabecera Asistente IA · logotipo ·
 * Configuración y barra inferior Inicio · Usuarios · Catálogo · Perfil. Quien no es ADMIN ve la
 * navegación del deportista sin cambios.
 */
@Component({
  selector: 'ns-shell',
  imports: [RouterOutlet, SidebarComponent, TopbarComponent, BottomNavComponent, AvisoCuentaComponent],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  host: {
    class: 'ns-shell',
    '[class.ns-shell--movil]': 'layout.esMovil()',
    '[class.ns-shell--colapsada]': 'layout.esTablet()',
    '[class.ns-shell--admin]': 'esModoAdmin()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent {
  readonly modo = input<ModoShell>('deportista');

  protected readonly layout = inject(LayoutService);
  private readonly auth = inject(AuthService);

  /** Navegación del administrador: por el rol, en cualquier pantalla (también Asistente y Configuración). */
  protected readonly esModoAdmin = computed(() => this.modo() === 'admin' || this.auth.esAdmin());
  protected readonly grupos = computed(() => gruposVisibles(this.esModoAdmin()));
  protected readonly inicio = computed(() => (this.esModoAdmin() ? RUTA_INICIO_ADMIN : '/inicio'));
  protected readonly titulo = tituloPagina();

  /** "Saltar al contenido": mueve el foco al <main> sin pasar por el router. */
  protected saltarAlContenido(evento: Event, main: HTMLElement): void {
    evento.preventDefault();
    main.focus();
  }
}
