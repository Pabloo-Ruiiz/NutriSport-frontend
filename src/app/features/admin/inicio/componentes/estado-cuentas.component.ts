import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import { formatearNumero } from '@shared/pipes/formato';
import { NsSkeletonComponent } from '@shared/ui/feedback/skeleton.component';
import { DIAS_ACTIVIDAD, type ResumenUsuarios, porcentaje } from '../inicio-admin';

/**
 * Estado de las cuentas: anillo verde con el % de emails verificados y, al lado, verificadas,
 * activas en DIAS_ACTIVIDAD días y administradores. Si solo se ha analizado una muestra, lo dice.
 */
@Component({
  selector: 'app-estado-cuentas',
  imports: [LucideDynamicIcon, NsSkeletonComponent],
  templateUrl: './estado-cuentas.component.html',
  styleUrl: './estado-cuentas.component.scss',
  host: { class: 'ns-pa-tarjeta ns-pa-bloque', role: 'region', 'aria-labelledby': 'ns-ia-cuentas-titulo' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstadoCuentasComponent {
  /** null si no se ha podido cargar. */
  readonly resumen = input<ResumenUsuarios | null>(null);
  readonly cargando = input(false, { transform: booleanAttribute });
  /** El resumen es de las cuentas más recientes, no de todas. */
  readonly parcial = input(false, { transform: booleanAttribute });

  protected readonly diasActividad = DIAS_ACTIVIDAD;
  protected readonly pctVerificadas = computed(() => {
    const r = this.resumen();
    return r ? porcentaje(r.verificadas, r.cuentas) : null;
  });
  /** Circunferencia del anillo (r = 52). */
  protected readonly circunferencia = 2 * Math.PI * 52;

  protected numero(valor: number | null | undefined): string {
    return valor === null || valor === undefined ? '—' : formatearNumero(valor);
  }
}
