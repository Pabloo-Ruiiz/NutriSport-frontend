import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';

import { formatearNumero } from '@shared/pipes/formato';

/**
 * Accesos a Usuarios, Catálogo y Asistente IA: tres tarjetas iguales con icono, descripción y un
 * dato real (cuentas; alimentos y recetas). En móvil, filas compactas.
 */
@Component({
  selector: 'app-accesos-admin',
  imports: [RouterLink, LucideDynamicIcon],
  templateUrl: './accesos-admin.component.html',
  styleUrl: './accesos-admin.component.scss',
  host: { role: 'navigation', 'aria-label': 'Accesos rápidos' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccesosAdminComponent {
  /** Totales; null o undefined si no se conocen (entonces no se muestran). */
  readonly usuarios = input<number | null | undefined>(null);
  readonly alimentos = input<number | null | undefined>(null);
  readonly recetas = input<number | null | undefined>(null);

  protected numero(valor: number | null | undefined): string {
    return valor === null || valor === undefined ? '—' : formatearNumero(valor);
  }
}
