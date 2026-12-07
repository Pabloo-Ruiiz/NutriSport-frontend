import { ChangeDetectionStrategy, Component, booleanAttribute, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';

import { CerrarSesionService } from './cerrar-sesion.service';
import { LogoComponent } from './logo.component';
import { NavListaComponent } from './nav-lista.component';
import type { GrupoNav } from './navegacion';

/**
 * Barra lateral (DESIGN.md §5.7): superficie de marca, 248 px; colapsada a 72 px (tableta) solo con
 * iconos. Arriba el logotipo, en medio los grupos (Principal, Entrenamiento, Inteligencia y, a los
 * administradores, Administración) y abajo «Cerrar sesión», el único de escritorio. El menú del usuario (Perfil,
 * Configuración) está en la cabecera.
 */
@Component({
  selector: 'ns-sidebar',
  imports: [RouterLink, LucideDynamicIcon, LogoComponent, NavListaComponent],
  template: `
    <a class="ns-sidebar__marca" [routerLink]="inicio()" aria-label="NutriSport AI, ir al inicio">
      <ns-logo negativo [soloIsotipo]="colapsada()" />
    </a>
    <nav class="ns-sidebar__nav" aria-label="Principal">
      <ns-nav-lista [grupos]="grupos()" [colapsada]="colapsada()" prefijo="ns-sidebar" />
    </nav>
    <div class="ns-sidebar__pie">
      <button
        type="button"
        class="ns-sidebar__salir"
        [attr.data-tooltip]="colapsada() ? 'Cerrar sesión' : null"
        (click)="cerrarSesion()"
      >
        <svg lucideIcon="log-out" [size]="20" aria-hidden="true"></svg>
        <span class="ns-sidebar__salir-texto">Cerrar sesión</span>
      </button>
    </div>
  `,
  styleUrl: './sidebar.component.scss',
  host: {
    class: 'ns-sidebar',
    '[class.ns-sidebar--colapsada]': 'colapsada()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarComponent {
  readonly grupos = input.required<readonly GrupoNav[]>();
  readonly colapsada = input(false, { transform: booleanAttribute });
  /** Destino del logotipo. */
  readonly inicio = input('/inicio');

  private readonly salida = inject(CerrarSesionService);

  protected cerrarSesion(): void {
    void this.salida.cerrarSesion();
  }
}
