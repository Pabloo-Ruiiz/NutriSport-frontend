import { Injectable, inject } from '@angular/core';

import { AuthService } from '@core/services/auth.service';
import { NsConfirmService } from '@shared/ui/overlay/confirm.service';

/**
 * «Cerrar sesión» con confirmación previa: lo usan la barra lateral, el menú de la cabecera, el
 * drawer móvil y el onboarding, para que todos pregunten lo mismo antes de salir.
 * Devuelve si se ha cerrado la sesión (false si el usuario cancela).
 */
@Injectable({ providedIn: 'root' })
export class CerrarSesionService {
  private readonly auth = inject(AuthService);
  private readonly confirmacion = inject(NsConfirmService);

  async cerrarSesion(): Promise<boolean> {
    const confirmado = await this.confirmacion.confirmar({
      titulo: '¿Cerrar sesión?',
      mensaje: 'Tendrás que volver a iniciar sesión para acceder a tus comidas, tu plan y tu progreso.',
      textoConfirmar: 'Cerrar sesión',
      textoCancelar: 'Cancelar',
    });
    if (!confirmado) return false;
    await this.auth.logout();
    return true;
  }
}
