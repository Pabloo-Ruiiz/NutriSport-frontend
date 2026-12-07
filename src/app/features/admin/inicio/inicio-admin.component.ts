import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { BehaviorSubject, type Observable, catchError, forkJoin, map, of, startWith, switchMap, tap } from 'rxjs';

import { iniciales } from '@core/layout/navegacion';
import { AdminCatalogoService } from '@core/services/admin/admin-catalogo.service';
import { AdminRecetasService } from '@core/services/admin/admin-recetas.service';
import { AdminUsuariosService } from '@core/services/admin/admin-usuarios.service';
import { AuthService } from '@core/services/auth.service';
import { RecetasService } from '@core/services/recetas.service';
import type { UsuarioAdminResponse } from '@core/models';
import { esCuentaAdmin, fotoDeAvatar } from '@core/util/avatar';
import { aHoraApi, hoyLocal } from '@core/util/fechas';
import { EtiquetaPipe } from '@shared/pipes/etiqueta.pipe';
import { FechaCortaPipe } from '@shared/pipes/fecha-corta.pipe';
import { formatearFecha, formatearNumero } from '@shared/pipes/formato';
import { NsBadgeComponent } from '@shared/ui/feedback/badge.component';
import { NsSkeletonComponent } from '@shared/ui/feedback/skeleton.component';
import { AccesosAdminComponent } from './componentes/accesos-admin.component';
import { EstadoCuentasComponent } from './componentes/estado-cuentas.component';
import { AtencionAdminComponent } from './componentes/atencion-admin.component';
import { VARIANTE_ESTADO } from '../usuarios/usuarios-admin';
import { DIAS_ACTIVIDAD, type DatosPanelAdmin, TAMANO_MUESTRA, porcentaje, resumirUsuarios } from './inicio-admin';

/** Altas recientes que se listan. */
const ALTAS_RECIENTES = 5;

/** Valor o null: una petición caída no tumba el resto del panel. */
function o<T>(peticion: Observable<T>): Observable<T | null> {
  return peticion.pipe(catchError(() => of(null)));
}

/** Saludo según la hora local. */
export function saludo(hora: number): string {
  if (hora >= 6 && hora < 14) return 'Buenos días';
  if (hora >= 14 && hora < 21) return 'Buenas tardes';
  return 'Buenas noches';
}

/**
 * Inicio del administrador (/admin/inicio). Todo sale del backend, sin cifras inventadas:
 *
 * - Totales con consultas de tamaño 1 (`totalElements`): cuentas, bloqueadas, alimentos, alérgenos
 *   por revisar, recetas del catálogo (página 1, para no consultar TheMealDB) e ingredientes.
 * - Las TAMANO_MUESTRA cuentas más recientes: altas de la semana, actividad (último acceso en 7
 *   días), verificación y administradores. Si hay más cuentas que la muestra, se indica.
 *
 * Orden: héroe con lo pendiente · 4 indicadores · accesos a Usuarios, Catálogo y Asistente IA ·
 * «Requiere atención» + estado de las cuentas · últimas altas. En móvil, lo pendiente sube por
 * delante de los accesos.
 */
@Component({
  selector: 'app-inicio-admin',
  imports: [
    RouterLink,
    LucideDynamicIcon,
    NsBadgeComponent,
    NsSkeletonComponent,
    EtiquetaPipe,
    FechaCortaPipe,
    EstadoCuentasComponent,
    AccesosAdminComponent,
    AtencionAdminComponent,
  ],
  templateUrl: './inicio-admin.component.html',
  styleUrl: './inicio-admin.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InicioAdminComponent {
  private readonly usuariosService = inject(AdminUsuariosService);
  private readonly catalogoService = inject(AdminCatalogoService);
  private readonly recetasAdmin = inject(AdminRecetasService);
  private readonly recetasService = inject(RecetasService);
  private readonly cuenta = inject(AuthService).cuenta;

  protected readonly hoy = hoyLocal();
  protected readonly fecha = formatearFecha(this.hoy, 'larga');
  protected readonly saludo = saludo(new Date().getHours());
  protected readonly nombre = computed(() => this.cuenta()?.nombre?.trim().split(/\s+/)[0] ?? '');
  protected readonly iniciales = iniciales;
  protected readonly varianteEstado = VARIANTE_ESTADO;
  protected readonly diasActividad = DIAS_ACTIVIDAD;

  private readonly recarga$ = new BehaviorSubject<void>(undefined);
  /** Hora de la última carga ("HH:mm"). */
  protected readonly actualizado = signal<string | null>(null);

  /** undefined mientras carga. */
  protected readonly datos = toSignal<DatosPanelAdmin | undefined>(
    this.recarga$.pipe(
      switchMap(() =>
        forkJoin({
          usuarios: o(this.usuariosService.buscar({ page: 0, size: 1 }).pipe(map((p) => p.totalElements))),
          bloqueados: o(
            this.usuariosService.buscar({ estado: 'BLOQUEADO', page: 0, size: 1 }).pipe(map((p) => p.totalElements)),
          ),
          muestra: o(this.usuariosService.buscar({ page: 0, size: TAMANO_MUESTRA }).pipe(map((p) => p.content))),
          alimentos: o(this.catalogoService.alimentos({ page: 0, size: 1 }).pipe(map((p) => p.totalElements))),
          alergenosPendientes: o(
            this.catalogoService.alimentos({ revisados: false, page: 0, size: 1 }).pipe(map((p) => p.totalElements)),
          ),
          // Página 1: la primera también consulta TheMealDB, y aquí solo interesa el total.
          recetas: o(this.recetasService.buscar({ page: 1, size: 1 }).pipe(map((r) => r.catalogo.totalElements))),
          ingredientes: o(this.recetasAdmin.mapeos({ page: 0, size: 1 }).pipe(map((p) => p.totalElements))),
          ingredientesPendientes: o(
            this.recetasAdmin.mapeos({ revisado: false, page: 0, size: 1 }).pipe(map((p) => p.totalElements)),
          ),
        }).pipe(
          tap(() => this.actualizado.set(aHoraApi(new Date()).slice(0, 5))),
          startWith(undefined),
        ),
      ),
    ),
  );

  protected readonly cargando = computed(() => this.datos() === undefined);
  /** Ninguna cifra: el backend no responde. */
  protected readonly sinConexion = computed(() => {
    const d = this.datos();
    return !!d && Object.values(d).every((v) => v === null);
  });

  protected readonly resumen = computed(() => {
    const muestra = this.datos()?.muestra;
    return muestra ? resumirUsuarios(muestra, this.hoy) : null;
  });
  /** La muestra no tiene todas las cuentas: actividad y verificación son de las más recientes. */
  protected readonly muestraParcial = computed(() => {
    const d = this.datos();
    return !!d?.muestra && d.usuarios !== null && d.muestra.length < d.usuarios;
  });

  protected readonly recientes = computed(() => this.datos()?.muestra?.slice(0, ALTAS_RECIENTES) ?? null);

  /**
   * Fotos de perfil de las últimas altas (GET /admin/usuarios/{id}/foto, una por cuenta). Las de
   * administración llevan el logotipo y no se piden. Mientras llegan, o si fallan, las iniciales.
   */
  private readonly fotos = toSignal(
    toObservable(this.recientes).pipe(
      switchMap((lista) => {
        const usuarios = (lista ?? []).filter((u) => !esCuentaAdmin(u.roles));
        if (!usuarios.length) return of(new Map<string, string | null>());
        return forkJoin(
          usuarios.map((u) =>
            this.usuariosService.foto(u.id).pipe(
              catchError(() => of(null)),
              map((foto) => [u.id, foto] as const),
            ),
          ),
        ).pipe(
          map((pares) => new Map<string, string | null>(pares)),
          startWith(new Map<string, string | null>()),
        );
      }),
    ),
    { initialValue: new Map<string, string | null>() },
  );

  /** Lo que se pinta en el avatar de una cuenta: el logotipo (ADMIN), su foto o null (iniciales). */
  protected avatarDe(u: UsuarioAdminResponse): string | null {
    return fotoDeAvatar(u.roles, this.fotos().get(u.id));
  }

  /** Revisiones de catálogo pendientes (alérgenos + ingredientes); null si no se sabe ninguna. */
  protected readonly pendientes = computed(() => {
    const d = this.datos();
    if (!d || (d.alergenosPendientes === null && d.ingredientesPendientes === null)) return null;
    return (d.alergenosPendientes ?? 0) + (d.ingredientesPendientes ?? 0);
  });
  /** Adónde lleva «Revisar pendientes»: primero alérgenos, después ingredientes. */
  protected readonly rutaPendientes = computed(() =>
    (this.datos()?.alergenosPendientes ?? 0) > 0
      ? { ruta: '/admin/catalogo/alimentos', query: { revisados: 'false' } as Record<string, string> }
      : { ruta: '/admin/ingredientes', query: {} as Record<string, string> },
  );
  /** % de ingredientes ya emparejados; null si no se sabe. */
  protected readonly emparejados = computed(() => {
    const d = this.datos();
    if (!d || d.ingredientes === null || d.ingredientesPendientes === null) return null;
    return d.ingredientes === 0 ? 100 : porcentaje(d.ingredientes - d.ingredientesPendientes, d.ingredientes);
  });

  protected readonly pctActivas = computed(() => {
    const r = this.resumen();
    return r ? porcentaje(r.activas, r.cuentas) : null;
  });

  protected numero(valor: number | null | undefined): string {
    return valor === null || valor === undefined ? '—' : formatearNumero(valor);
  }

  protected recargar(): void {
    this.recarga$.next();
  }
}
