import type { UsuarioAdminResponse } from '@core/models';
import { aFechaApi, sumarDias } from '@core/util/fechas';

/** Ventana de "activos": último acceso en los últimos 7 días (hoy incluido). */
export const DIAS_ACTIVIDAD = 7;
/** Cuentas más recientes que se piden para calcular la actividad y las altas (máximo de la API). */
export const TAMANO_MUESTRA = 100;

export interface ResumenUsuarios {
  /** Cuentas analizadas (la muestra). */
  cuentas: number;
  /** Con acceso en los últimos DIAS_ACTIVIDAD días. */
  activas: number;
  verificadas: number;
  administradores: number;
  /** Altas en los últimos DIAS_ACTIVIDAD días. */
  altasSemana: number;
}

/** Día local ("AAAA-MM-DD") de una fecha ISO con zona; null si no es válida. */
export function diaLocal(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const fecha = new Date(iso);
  return Number.isNaN(fecha.getTime()) ? null : aFechaApi(fecha);
}

/** Cifras de las cuentas de la muestra (verificadas, activas, administradores y altas recientes). */
export function resumirUsuarios(usuarios: readonly UsuarioAdminResponse[], hoy: string): ResumenUsuarios {
  const desde = sumarDias(hoy, -(DIAS_ACTIVIDAD - 1));
  const enVentana = (iso: string | null) => {
    const dia = diaLocal(iso);
    return dia !== null && dia >= desde && dia <= hoy;
  };
  return {
    cuentas: usuarios.length,
    activas: usuarios.filter((u) => u.estado === 'ACTIVO' && enVentana(u.ultimoAcceso)).length,
    verificadas: usuarios.filter((u) => u.emailVerificado).length,
    administradores: usuarios.filter((u) => u.roles.includes('ADMIN')).length,
    altasSemana: usuarios.filter((u) => enVentana(u.creadoEn)).length,
  };
}

/** Porcentaje entero (0 si no hay base). */
export function porcentaje(parte: number, total: number): number {
  return total > 0 ? Math.round((parte / total) * 100) : 0;
}

/** Lo que el panel pide al backend. Cada cifra es null si su petición ha fallado. */
export interface DatosPanelAdmin {
  usuarios: number | null;
  bloqueados: number | null;
  /** Las cuentas más recientes (hasta TAMANO_MUESTRA), de la más nueva a la más antigua. */
  muestra: UsuarioAdminResponse[] | null;
  alimentos: number | null;
  alergenosPendientes: number | null;
  recetas: number | null;
  ingredientes: number | null;
  ingredientesPendientes: number | null;
}
