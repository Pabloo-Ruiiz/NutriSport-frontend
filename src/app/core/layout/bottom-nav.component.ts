import { ChangeDetectionStrategy, Component, booleanAttribute, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { filter, map, startWith } from 'rxjs';

import { NsDialogService } from '@shared/ui/overlay/dialog.service';
import { BARRA_INFERIOR, BARRA_INFERIOR_ADMIN, type ElementoNav, rutaDentroDe } from './navegacion';
import { type DatosHojaOpciones, RegistrarSheetComponent } from './registrar-sheet.component';

/**
 * Barra inferior fija en móvil (DESIGN.md §6.4): Inicio · Comidas · [acceso rápido] · Actividad ·
 * Perfil. Para el administrador (`admin`): Inicio · Usuarios · Catálogo · Perfil. El botón central, en verde, abre Foto del plato y Escanear código; los
 * elementos con hijos (Actividad) abren una hoja con ellos (Entrenamientos y Estadísticas) y se
 * marcan como activos en cualquiera de sus rutas.
 */
@Component({
  selector: 'ns-bottom-nav',
  imports: [RouterLink, RouterLinkActive, LucideDynamicIcon],
  template: `
    <nav class="ns-bottom-nav" aria-label="Navegación inferior">
      @if (admin()) {
        <ul class="ns-bottom-nav__lista ns-bottom-nav__lista--cuatro" role="list">
          @for (elemento of barraAdmin; track elemento.ruta) {
            <li>
              <a
                class="ns-bottom-nav__enlace"
                [routerLink]="elemento.ruta"
                routerLinkActive="ns-bottom-nav__enlace--activo"
                ariaCurrentWhenActive="page"
              >
                <span class="ns-bottom-nav__icono" aria-hidden="true">
                  <svg [lucideIcon]="elemento.icono" [size]="22"></svg>
                </span>
                <span>{{ elemento.etiqueta }}</span>
              </a>
            </li>
          }
        </ul>
      } @else {
        <ul class="ns-bottom-nav__lista" role="list">
          @for (elemento of barra.izquierda; track elemento.ruta) {
            <li>
              <a
                class="ns-bottom-nav__enlace"
                [routerLink]="elemento.ruta"
                routerLinkActive="ns-bottom-nav__enlace--activo"
                ariaCurrentWhenActive="page"
              >
                <svg [lucideIcon]="elemento.icono" [size]="22" aria-hidden="true"></svg>
                <span>{{ elemento.etiqueta }}</span>
              </a>
            </li>
          }
          <li class="ns-bottom-nav__central">
            <button
              type="button"
              class="ns-bottom-nav__registrar"
              aria-label="Registrar: foto del plato o escanear código"
              aria-haspopup="dialog"
              (click)="abrirRegistro()"
            >
              <svg lucideIcon="camera" [size]="24" aria-hidden="true"></svg>
            </button>
          </li>
          @for (elemento of barra.derecha; track elemento.ruta) {
            <li>
              @if (elemento.hijos?.length) {
                <button
                  type="button"
                  class="ns-bottom-nav__enlace"
                  [class.ns-bottom-nav__enlace--activo]="activo(elemento)"
                  [attr.aria-current]="activo(elemento) ? 'page' : null"
                  aria-haspopup="dialog"
                  (click)="abrirHijos(elemento)"
                >
                  <svg [lucideIcon]="elemento.icono" [size]="22" aria-hidden="true"></svg>
                  <span>{{ elemento.etiqueta }}</span>
                </button>
              } @else {
                <a
                  class="ns-bottom-nav__enlace"
                  [routerLink]="elemento.ruta"
                  routerLinkActive="ns-bottom-nav__enlace--activo"
                  ariaCurrentWhenActive="page"
                >
                  <svg [lucideIcon]="elemento.icono" [size]="22" aria-hidden="true"></svg>
                  <span>{{ elemento.etiqueta }}</span>
                </a>
              }
            </li>
          }
        </ul>
      }
    </nav>
  `,
  styleUrl: './bottom-nav.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BottomNavComponent {
  /** Administrador: Inicio · Usuarios · Catálogo · Perfil, cuatro accesos iguales y sin botón central. */
  readonly admin = input(false, { transform: booleanAttribute });

  private readonly dialogos = inject(NsDialogService);
  private readonly router = inject(Router);
  protected readonly barra = BARRA_INFERIOR;
  protected readonly barraAdmin = BARRA_INFERIOR_ADMIN;

  /** URL actual, para marcar «Actividad» en Entrenamientos y Estadísticas. */
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  protected activo(elemento: ElementoNav): boolean {
    return rutaDentroDe(this.url(), elemento.hijos ?? [elemento]);
  }

  protected abrirRegistro(): void {
    this.dialogos.open(RegistrarSheetComponent, { titulo: 'Registrar', size: 'sm' });
  }

  protected abrirHijos(elemento: ElementoNav): void {
    this.dialogos.open<RegistrarSheetComponent, unknown, DatosHojaOpciones>(RegistrarSheetComponent, {
      titulo: elemento.etiqueta,
      size: 'sm',
      data: { acciones: elemento.hijos ?? [] },
    });
  }
}
