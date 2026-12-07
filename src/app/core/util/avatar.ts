import type { Rol } from '../models';

/** Foto de perfil de las cuentas con el rol ADMIN: el isotipo de NutriSport (no se puede cambiar). */
export const LOGO_AVATAR = 'marca/logo-mark.svg';

/** Si la cuenta es de administración (lleva el logotipo como foto). */
export function esCuentaAdmin(roles: readonly Rol[] | null | undefined): boolean {
  return !!roles?.includes('ADMIN');
}

/** Lo que se pinta en el avatar: el logotipo para un ADMIN; si no, su foto (o null para las iniciales). */
export function fotoDeAvatar(roles: readonly Rol[] | null | undefined, foto: string | null | undefined): string | null {
  return esCuentaAdmin(roles) ? LOGO_AVATAR : (foto ?? null);
}
