import { Injectable, inject, linkedSignal } from '@angular/core';

import { AuthService } from './auth.service';

const PREFIJO_CLAVE = 'nutrisport.foto-perfil.';

/**
 * Foto de perfil del usuario (DESIGN.md «Mi perfil»). La API no admite fotos de perfil: se guarda en
 * este navegador como data URL (JPEG cuadrado de 320 px, ver core/util/imagen.ts), una por cuenta.
 * No viaja al servidor ni a otros dispositivos.
 *
 * `foto` sigue a la cuenta con sesión: al cambiar de usuario o cerrar sesión, se relee (o queda null).
 */
@Injectable({ providedIn: 'root' })
export class FotoPerfilService {
  private readonly auth = inject(AuthService);

  readonly foto = linkedSignal<string | null>(() => this.leer(this.auth.cuenta()?.id ?? null));

  /** Guarda la foto. Devuelve false si el navegador no la ha podido guardar (se ve hasta recargar). */
  guardar(foto: string): boolean {
    this.foto.set(foto);
    const id = this.auth.cuenta()?.id;
    if (!id) return false;
    try {
      localStorage.setItem(PREFIJO_CLAVE + id, foto);
      return true;
    } catch {
      return false;
    }
  }

  eliminar(id = this.auth.cuenta()?.id): void {
    if (id === this.auth.cuenta()?.id) this.foto.set(null);
    if (!id) return;
    try {
      localStorage.removeItem(PREFIJO_CLAVE + id);
    } catch {
      // Sin almacenamiento no hay ninguna foto guardada que borrar.
    }
  }

  private leer(id: string | null): string | null {
    if (!id) return null;
    try {
      return localStorage.getItem(PREFIJO_CLAVE + id);
    } catch {
      return null;
    }
  }
}
