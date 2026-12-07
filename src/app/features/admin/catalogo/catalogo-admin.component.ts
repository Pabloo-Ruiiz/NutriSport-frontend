import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';

import type { NsOpcion } from '@shared/ui/form/control-valor';
import { NsTabPanelDirective, NsTabsComponent } from '@shared/ui/nav/tabs.component';

type PestanaCatalogo = 'alimentos' | 'categorias' | 'recetas';

const PESTANAS: NsOpcion<PestanaCatalogo>[] = [
  { valor: 'alimentos', etiqueta: 'Alimentos', icono: 'apple' },
  { valor: 'categorias', etiqueta: 'Categorías', icono: 'folder-tree' },
  { valor: 'recetas', etiqueta: 'Recetas', icono: 'chef-hat' },
];

/**
 * Catálogo (/admin/catalogo, DESIGN.md §7.17): pestañas Alimentos · Categorías · Recetas, cada una con su
 * ruta hija (/admin/catalogo/alimentos, /admin/catalogo/categorias). La pestaña activa sale de la
 * URL y cambiar de pestaña navega; así cada una se puede enlazar y conserva sus filtros en la URL.
 * Pestañas en cápsula, del mismo ancho, con icono y la activa en verde.
 */
@Component({
  selector: 'app-catalogo-admin',
  imports: [RouterOutlet, NsTabsComponent, NsTabPanelDirective],
  template: `
    <header class="ns-catalogo__cabecera">
      <h2 class="ns-text-h3 ns-catalogo__titulo">Catálogo</h2>
      <p class="ns-catalogo__ayuda">
        Alimentos públicos y de usuarios, revisión de alérgenos, categorías y recetas públicas.
      </p>
    </header>
    <ns-tabs
      [pestanas]="pestanas"
      [seleccionada]="activa()"
      (seleccionadaChange)="ir($event)"
      etiqueta="Secciones del catálogo"
    >
      <div class="ns-catalogo__panel" [nsTabPanel]="activa()">
        <router-outlet />
      </div>
    </ns-tabs>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-5);
    }
    .ns-catalogo__titulo {
      margin: 0;
    }
    .ns-catalogo__ayuda {
      margin: var(--ns-space-1) 0 0;
      color: var(--ns-text-secondary);
    }
    .ns-catalogo__panel {
      padding-top: var(--ns-space-5);
    }
    /* Pestañas en cápsula: tres del mismo ancho, la activa en verde. */
    :host ::ng-deep .ns-tabs__lista {
      display: inline-grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 4px;
      padding: 4px;
      overflow: visible;
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-full);
      background: linear-gradient(180deg, rgba(50, 213, 131, 0.06), rgba(50, 213, 131, 0.02)), #0d1913;
    }
    :host ::ng-deep .ns-tabs__tab {
      justify-content: center;
      min-width: 148px;
      height: 42px;
      padding: 0 var(--ns-space-4);
      border-radius: var(--ns-radius-full);
      font-weight: 600;
      transition:
        background-color var(--ns-duration-fast) var(--ns-ease-out),
        color var(--ns-duration-fast) var(--ns-ease-out);
    }
    :host ::ng-deep .ns-tabs__tab::after {
      display: none;
    }
    :host ::ng-deep .ns-tabs__tab:hover:not(.ns-tabs__tab--activa) {
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
    :host ::ng-deep .ns-tabs__tab--activa {
      background: var(--ns-action-primary);
      color: #fff;
    }
    @media (max-width: 767.98px) {
      :host ::ng-deep .ns-tabs__lista {
        display: grid;
        width: 100%;
      }
      :host ::ng-deep .ns-tabs__tab {
        min-width: 0;
        padding: 0 var(--ns-space-2);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host ::ng-deep .ns-tabs__tab {
        transition: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogoAdminComponent {
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);

  protected readonly pestanas = PESTANAS;

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((evento) => evento instanceof NavigationEnd),
      map(() => this.router.url),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  /** Pestaña de la URL (/admin/catalogo/categorias?… → 'categorias'); por defecto Alimentos. */
  protected readonly activa = computed<PestanaCatalogo>(() => {
    const segmento = this.url().split('?')[0].split('/').pop();
    return segmento === 'categorias' || segmento === 'recetas' ? segmento : 'alimentos';
  });

  protected ir(pestana: string | null): void {
    if (pestana && pestana !== this.activa()) void this.router.navigate([pestana], { relativeTo: this.ruta });
  }
}
