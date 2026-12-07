import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { catchError, distinctUntilChanged, firstValueFrom, map, of, switchMap } from 'rxjs';

import { environment } from '@env/environment';
import { LOGO_AVATAR, esCuentaAdmin } from '../util/avatar';
import { AuthService } from './auth.service';

/** Clave de las fotos que se guardaban antes solo en el navegador (se suben al servidor y se borran). */
const PREFIJO_CLAVE = 'nutrisport.foto-perfil.';

interface FotoPerfilResponse {
  /** data URL; null si la cuenta no tiene foto. */
  foto: string | null;
}

/**
 * Foto de perfil de la cuenta con sesión (DESIGN.md «Mi perfil»): GET/PUT/DELETE /cuenta/foto, como
 * data URL (JPEG cuadrado de 320 px, ver core/util/foto-perfil.ts). Se guarda en el servidor, así
 * que se ve en cualquier dispositivo y la ven también los administradores.
 *
 * - `foto` sigue a la cuenta con sesión: al cambiar de usuario o cerrar sesión, se vuelve a pedir
 *   (o queda null).
 * - Las fotos que versiones anteriores guardaban solo en este navegador se suben la primera vez (si
 *   la cuenta aún no tiene foto en el servidor) y se borran del navegador.
 * - Las cuentas con el rol ADMIN llevan siempre el logotipo de NutriSport (LOGO_AVATAR): no se pide
 *   ni se cambia su foto.
 */
@Injectable({ providedIn: 'root' })
export class FotoPerfilService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${environment.apiUrl}/cuenta/foto`;

  /** Foto guardada en el servidor para la cuenta con sesión. */
  private readonly fotoCuenta = signal<string | null>(null);
  /** true si la cuenta con sesión es de administración. */
  readonly esLogo = computed(() => esCuentaAdmin(this.auth.cuenta()?.roles));
  /** Lo que se pinta en el avatar: el logotipo (ADMIN), la foto o null (iniciales). */
  readonly foto = computed(() => (this.esLogo() ? LOGO_AVATAR : this.fotoCuenta()));

  constructor() {
    toObservable(this.auth.cuenta)
      .pipe(
        map((cuenta) => (cuenta && !esCuentaAdmin(cuenta.roles) ? cuenta.id : null)),
        distinctUntilChanged(),
        switchMap((id) => (id ? this.cargar(id) : of(null))),
      )
      .subscribe((foto) => this.fotoCuenta.set(foto));
  }

  /** Guarda la foto en el servidor (sustituye la anterior). Lanza el error si no se ha podido guardar. */
  async guardar(foto: string): Promise<void> {
    const respuesta = await firstValueFrom(this.http.put<FotoPerfilResponse>(this.url, { foto }));
    this.fotoCuenta.set(respuesta.foto ?? foto);
    this.olvidarLocal(this.auth.cuenta()?.id);
  }

  /** Borra la foto en el servidor. Lanza el error si no se ha podido borrar. */
  async eliminar(): Promise<void> {
    await firstValueFrom(this.http.delete<void>(this.url));
    this.fotoCuenta.set(null);
    this.olvidarLocal(this.auth.cuenta()?.id);
  }

  /** Borra la copia antigua de este navegador (p. ej. al eliminar la cuenta; el servidor ya borra la suya). */
  olvidarLocal(id: string | null | undefined): void {
    if (!id) return;
    try {
      localStorage.removeItem(PREFIJO_CLAVE + id);
    } catch {
      // Sin almacenamiento no hay nada que borrar.
    }
  }

  /** Pide la foto; si el servidor no tiene y queda una copia antigua en el navegador, la sube. */
  private cargar(id: string) {
    const local = this.leerLocal(id);
    return this.http.get<FotoPerfilResponse>(this.url).pipe(
      switchMap(({ foto }) => {
        if (foto || !local) {
          if (foto) this.olvidarLocal(id);
          return of(foto);
        }
        return this.http.put<FotoPerfilResponse>(this.url, { foto: local }).pipe(
          map((r) => {
            this.olvidarLocal(id);
            return r.foto ?? local;
          }),
          catchError(() => of(local)),
        );
      }),
      // Sin conexión, al menos la copia local (si la hay).
      catchError(() => of(local)),
    );
  }

  private leerLocal(id: string): string | null {
    try {
      return localStorage.getItem(PREFIJO_CLAVE + id);
    } catch {
      return null;
    }
  }
}
