import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { RUTA_INICIO_ADMIN } from '../layout/navegacion';
import { AuthService } from '../services/auth.service';
import { perfilGuard } from './perfil.guard';

/**
 * Apartados de nutrición y deporte del cliente (Inicio, Comidas, Planificador, Actividad, Mi
 * perfil…). Quien tiene el rol ADMIN usa su propia navegación: va a /admin/inicio, sin pedir su
 * perfil deportivo. El resto pasa por perfilGuard (sin perfil, a /bienvenida).
 */
export const zonaDeportistaGuard: CanActivateFn = (route, state) => {
  if (inject(AuthService).esAdmin()) return inject(Router).parseUrl(RUTA_INICIO_ADMIN);
  return perfilGuard(route, state);
};

/**
 * Asistente IA: el administrador lo tiene en su navegación y entra sin perfil deportivo; el resto,
 * como cualquier apartado del cliente, necesita el perfil (perfilGuard).
 */
export const asistenteGuard: CanActivateFn = (route, state) => {
  if (inject(AuthService).esAdmin()) return true;
  return perfilGuard(route, state);
};
