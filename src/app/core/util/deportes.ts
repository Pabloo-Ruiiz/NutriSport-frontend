// Nombres visibles de los deportes (los de las tarjetas del onboarding y de «Nuevo entrenamiento»).
// El catálogo del backend (GET /entrenamientos/tipos) los nombra con su variante MET («Carrera
// 9,7 km/h», «Entrenamiento de fuerza moderado»…); en toda la web se muestra el nombre corto.
// El código del catálogo no cambia: es el que se envía y se guarda.
import type { EntrenamientoResponse, TipoActividadResponse } from '../models';

export const NOMBRES_DEPORTE: Readonly<Record<string, string>> = {
  SENDERISMO: 'Senderismo',
  CAMINAR_5_6KMH: 'Caminar',
  FITNESS_HIBRIDO: 'Fitness Hybrid',
  CARRERA_9_7KMH: 'Carrera',
  CICLISMO_16_19KMH: 'Ciclismo',
  FUTBOL_PARTIDO: 'Fútbol',
  BALONCESTO_PARTIDO: 'Baloncesto',
  PADEL: 'Pádel',
  TENIS_INDIVIDUAL: 'Tenis',
  CROSSFIT: 'CrossFit',
  FUERZA_MODERADA: 'Gimnasio',
  NATACION_MODERADA: 'Natación',
  TRIATLON: 'Triatlón',
  ESQUI: 'Esquí',
  ESCALADA: 'Escalada',
  TRAIL: 'Trail',
};

/** Icono (Lucide, registrado en shared/design/iconos.ts) de cada deporte principal. */
export const ICONOS_DEPORTE: Readonly<Record<string, string>> = {
  SENDERISMO: 'hiking-stick',
  CAMINAR_5_6KMH: 'footprints',
  FITNESS_HIBRIDO: 'flame',
  CARRERA_9_7KMH: 'sport-shoe',
  CICLISMO_16_19KMH: 'bike',
  FUTBOL_PARTIDO: 'goal',
  BALONCESTO_PARTIDO: 'volleyball',
  PADEL: 'disc',
  TENIS_INDIVIDUAL: 'circle-dot',
  CROSSFIT: 'weight',
  FUERZA_MODERADA: 'dumbbell',
  NATACION_MODERADA: 'waves-ladder',
  TRIATLON: 'medal',
  ESQUI: 'mountain-snow',
  ESCALADA: 'mountain',
  TRAIL: 'route',
};

/** Nombre visible de un deporte: el corto si es uno de los principales; si no, el del servidor (o el código). */
export function nombreDeporte(codigo: string | null | undefined, nombreServidor?: string | null): string {
  return (codigo && NOMBRES_DEPORTE[codigo]) || nombreServidor || codigo || '';
}

/** Tipo de actividad del catálogo con el nombre visible. */
export function conNombreTipo(t: TipoActividadResponse): TipoActividadResponse {
  return { ...t, nombre: nombreDeporte(t.codigo, t.nombre) };
}

/** Entrenamiento con el nombre visible de su actividad. */
export function conNombreEntrenamiento<T extends EntrenamientoResponse>(e: T): T {
  return { ...e, tipoActividadNombre: nombreDeporte(e.tipoActividadCodigo, e.tipoActividadNombre) };
}
