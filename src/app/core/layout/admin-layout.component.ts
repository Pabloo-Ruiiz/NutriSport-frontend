import { ChangeDetectionStrategy, Component } from '@angular/core';

import { ShellComponent } from './shell.component';

/**
 * Zona de administración (/admin/**, con adminGuard): el mismo shell con la navegación del
 * administrador (franja verde, distintivo "Admin", Inicio · Usuarios · Catálogo · Asistente IA).
 */
@Component({
  selector: 'ns-admin-layout',
  imports: [ShellComponent],
  template: `<ns-shell modo="admin" />`,
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLayoutComponent {}
