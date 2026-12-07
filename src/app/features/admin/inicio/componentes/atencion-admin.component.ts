import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';

import { formatearNumero } from '@shared/pipes/formato';
import { NsSkeletonComponent } from '@shared/ui/feedback/skeleton.component';
import type { DatosPanelAdmin } from '../inicio-admin';

/**
 * «Requiere atención»: alérgenos por revisar, ingredientes sin emparejar (con el % emparejado) y
 * cuentas bloqueadas, cada fila enlazada a su listado ya filtrado. Lo pendiente va en ámbar con su
 * icono; la cabecera dice «Al día» o cuántas revisiones quedan.
 */
@Component({
  selector: 'app-atencion-admin',
  imports: [RouterLink, LucideDynamicIcon, NsSkeletonComponent],
  templateUrl: './atencion-admin.component.html',
  styleUrl: './atencion-admin.component.scss',
  host: { class: 'ns-pa-tarjeta ns-pa-bloque', role: 'region', 'aria-labelledby': 'ns-ia-atencion-titulo' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AtencionAdminComponent {
  /** undefined mientras carga. */
  readonly datos = input<DatosPanelAdmin | undefined>(undefined);
  /** Revisiones pendientes (alérgenos + ingredientes); null si no se saben. */
  readonly pendientes = input<number | null>(null);
  /** % de ingredientes emparejados; null si no se sabe. */
  readonly emparejados = input<number | null>(null);

  protected numero(valor: number | null | undefined): string {
    return valor === null || valor === undefined ? '—' : formatearNumero(valor);
  }
}
