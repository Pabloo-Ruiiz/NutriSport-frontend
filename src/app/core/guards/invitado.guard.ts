import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { RUTA_INICIO_ADMIN } from '../layout/navegacion';
import type { Rol } from '../models';
import { AuthService } from '../services/auth.service';

/**
 * Pantallas públicas (login, registro, recuperar contraseña): con sesión abierta no tienen
 * sentido, así que se va a la zona del usuario: /admin/inicio si tiene el rol ADMIN; si no, /inicio.
 */
export const invitadoGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (!auth.autenticado()) return true;

  return inject(Router).parseUrl(rutaDeInicio(auth.cuenta()?.roles));
};

/**
 * Página de inicio según los roles: /admin/inicio si tiene el rol ADMIN (aunque también sea
 * DEPORTISTA: el administrador usa su propia navegación); si no, /inicio.
 */
export function rutaDeInicio(roles: readonly Rol[] | null | undefined): string {
  return (roles ?? []).includes('ADMIN') ? RUTA_INICIO_ADMIN : '/inicio';
}
