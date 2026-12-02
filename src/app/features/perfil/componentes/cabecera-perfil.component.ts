import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { PerfilResponse } from '@core/models';
import { FotoPerfilService } from '@core/services/foto-perfil.service';
import { formatearNumero } from '@shared/pipes/formato';
import { NsDialogService } from '@shared/ui/overlay/dialog.service';
import { FotoPerfilDialogComponent } from './foto-perfil-dialog.component';

/**
 * Cabecera de marca de Mi perfil (DESIGN.md «Mi perfil»): degradado de héroe e isotipo de marca de
 * agua; avatar (foto de perfil o iniciales; al pulsarlo, «Foto de perfil»), overline «Tu perfil deportivo», nombre y chips de deporte y
 * objetivo; a la derecha (debajo en < 1024 px), cuatro datos iguales: energía diaria, peso, altura
 * y días de entreno. Muestra lo guardado, no lo que se está editando.
 */
@Component({
  selector: 'app-cabecera-perfil',
  imports: [LucideDynamicIcon],
  templateUrl: './cabecera-perfil.component.html',
  styleUrl: './cabecera-perfil.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CabeceraPerfilComponent {
  readonly avatar = input.required<string>();
  readonly nombre = input.required<string>();
  readonly deporte = input('');
  readonly iconoDeporte = input('activity');
  readonly objetivo = input('');
  readonly iconoObjetivo = input('goal');
  readonly perfil = input<PerfilResponse | null>(null);
  /** Energía diaria objetivo (kcal), o null si aún no se conoce. */
  readonly kcal = input<number | null>(null);

  protected readonly n = formatearNumero;
  protected readonly foto = inject(FotoPerfilService).foto;
  private readonly dialogos = inject(NsDialogService);

  protected cambiarFoto(): void {
    this.dialogos.open(FotoPerfilDialogComponent, { titulo: 'Foto de perfil', size: 'sm' });
  }
}
