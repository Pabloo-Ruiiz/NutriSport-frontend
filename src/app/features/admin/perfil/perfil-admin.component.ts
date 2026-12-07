import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';

import { CerrarSesionService } from '@core/layout/cerrar-sesion.service';
import { iniciales } from '@core/layout/navegacion';
import type { Rol } from '@core/models';
import { ETIQUETAS_ESTADO_USUARIO, ETIQUETAS_ROL } from '@core/models/etiquetas';
import { AuthService } from '@core/services/auth.service';
import { FotoPerfilService } from '@core/services/foto-perfil.service';

export interface AjusteAdmin {
  etiqueta: string;
  descripcion: string;
  icono: string;
  ruta: string;
}

/** Secciones de Configuración que se ofrecen desde el perfil del administrador. */
export const AJUSTES_ADMIN: readonly AjusteAdmin[] = [
  {
    etiqueta: 'Datos de la cuenta',
    descripcion: 'Nombre, email y unidades',
    icono: 'user-cog',
    ruta: '/configuracion/cuenta',
  },
  {
    etiqueta: 'Seguridad',
    descripcion: 'Contraseña y sesiones abiertas',
    icono: 'key-round',
    ruta: '/configuracion/seguridad',
  },
  {
    etiqueta: 'Privacidad y datos',
    descripcion: 'Consentimiento y exportación',
    icono: 'lock',
    ruta: '/configuracion/privacidad',
  },
  {
    etiqueta: 'Uso de IA',
    descripcion: 'Límites diarios del asistente',
    icono: 'sparkles',
    ruta: '/configuracion/uso-ia',
  },
];

/** Primero ADMIN, después el resto. */
const ORDEN_ROL: Record<Rol, number> = { ADMIN: 0, DEPORTISTA: 1 };

/**
 * Perfil del administrador (/admin/perfil): la cuenta, no el perfil deportivo. Cabecera de marca
 * con la foto (o las iniciales), nombre, email y roles; los datos de la cuenta; accesos a las
 * secciones de Configuración y «Cerrar sesión» (en móvil no hay barra lateral).
 */
@Component({
  selector: 'app-perfil-admin',
  imports: [RouterLink, LucideDynamicIcon],
  templateUrl: './perfil-admin.component.html',
  styleUrl: './perfil-admin.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PerfilAdminComponent {
  private readonly salida = inject(CerrarSesionService);
  protected readonly cuenta = inject(AuthService).cuenta;
  protected readonly foto = inject(FotoPerfilService).foto;

  protected readonly avatar = computed(() => iniciales(this.cuenta()?.nombre));
  protected readonly roles = computed(() =>
    [...(this.cuenta()?.roles ?? [])]
      .sort((a, b) => ORDEN_ROL[a] - ORDEN_ROL[b])
      .map((rol) => ({ rol, etiqueta: ETIQUETAS_ROL[rol] })),
  );
  protected readonly estado = computed(() => {
    const estado = this.cuenta()?.estado;
    return estado ? ETIQUETAS_ESTADO_USUARIO[estado] : '—';
  });
  protected readonly ajustes = AJUSTES_ADMIN;

  protected cerrarSesion(): void {
    void this.salida.cerrarSesion();
  }
}
