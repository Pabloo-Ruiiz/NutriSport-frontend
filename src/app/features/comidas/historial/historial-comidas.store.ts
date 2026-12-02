import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, Subscription, catchError, forkJoin, map, of, switchMap } from 'rxjs';

import type { ComidasDiaResponse, OrigenComida, RegistroComidaResponse, TipoComida } from '@core/models';
import { AlimentosService } from '@core/services/alimentos.service';
import { ComidasService, MAX_DIAS_HISTORIAL } from '@core/services/comidas.service';
import { type ApiError, aApiError } from '@core/util/api-error';
import { hoyLocal, sumarDias } from '@core/util/fechas';

/** Días que se cargan por defecto y con cada "Cargar 30 días más". */
export const DIAS_POR_TRAMO = 30;

/**
 * Si un "Cargar más" no trae comidas, se busca hasta este número de días más atrás: si hay alguna,
 * se salta el hueco hasta ella; si no, se da el historial por terminado.
 */
export const DIAS_SONDEO = 365;

/** Tipo de fallo al cargar: sin conexión (o servidor inaccesible) frente a error del servidor. */
export type TipoErrorHistorial = 'conexion' | 'servidor';

/** Sin respuesta (status 0) o el proxy/servidor no está disponible (502–504). */
export function tipoError(error: ApiError): TipoErrorHistorial {
  return error.codigo === 'SIN_CONEXION' || error.status === 0 || [502, 503, 504].includes(error.status)
    ? 'conexion'
    : 'servidor';
}

export interface FiltrosHistorial {
  desde: string; // "AAAA-MM-DD"
  hasta: string;
  /** Se filtra en el servidor (parámetro `tipo`). */
  tipo: TipoComida | null;
  /** Se filtra en el cliente; vacío = todos. */
  origenes: OrigenComida[];
}

export interface DiaHistorial {
  fecha: string;
  comidas: RegistroComidaResponse[];
  /** Suma de las comidas que se ven (con el filtro de origen aplicado). */
  kcal: number;
  proteina: number;
  carbohidratos: number;
  grasa: number;
}

export function filtrosPorDefecto(): FiltrosHistorial {
  const hoy = hoyLocal();
  return { desde: sumarDias(hoy, -(DIAS_POR_TRAMO - 1)), hasta: hoy, tipo: null, origenes: [] };
}

/** Filtros aplicados: las fechas (si no son las de por defecto) cuentan 1, el tipo 1 y cada origen 1. */
export function contarFiltros(f: FiltrosHistorial): number {
  const def = filtrosPorDefecto();
  return (f.desde !== def.desde || f.hasta !== def.hasta ? 1 : 0) + (f.tipo ? 1 : 0) + f.origenes.length;
}

type Estado = 'cargando' | 'error' | 'listo';

const tieneComidas = (dias: readonly ComidasDiaResponse[]) => dias.some((d) => d.comidas.length > 0);

/**
 * Estado del historial de comidas (DESIGN.md §7.9): filtros, días cargados (de `desdeCargado` a
 * `filtros.hasta`), filtro de origen en el cliente y resumen del periodo. "Cargar más" amplía el
 * rango hacia atrás sin volver a pedir lo ya cargado.
 */
@Injectable()
export class HistorialComidasStore {
  private readonly comidasService = inject(ComidasService);
  private readonly alimentos = inject(AlimentosService);

  readonly filtros = signal<FiltrosHistorial>(filtrosPorDefecto());
  /** Primer día cargado: `filtros.desde` o antes, tras "Cargar más". */
  readonly desdeCargado = signal(this.filtros().desde);
  readonly estado = signal<Estado>('cargando');
  readonly error = signal<string | null>(null);
  readonly tipoError = signal<TipoErrorHistorial>('servidor');
  readonly cargandoMas = signal(false);
  /**
   * true si el usuario no ha registrado nunca una comida (GET /alimentos/recientes vacío). Solo se
   * comprueba cuando lo cargado no tiene comidas; null mientras no se sabe.
   */
  readonly sinHistorial = signal<boolean | null>(null);
  /** No hay comidas anteriores a lo cargado (tras un "Cargar más" que no encontró nada). */
  readonly finHistorial = signal(false);

  private readonly dias = signal<ComidasDiaResponse[]>([]);
  private peticion?: Subscription;
  private peticionMas?: Subscription;

  /** Días con alguna comida visible, del más reciente al más antiguo. */
  readonly diasVisibles = computed<DiaHistorial[]>(() => {
    const origenes = new Set(this.filtros().origenes);
    return this.dias()
      .map((d) => {
        const comidas = origenes.size ? d.comidas.filter((c) => origenes.has(c.origen)) : d.comidas;
        const suma = (k: 'kcal' | 'proteina' | 'carbohidratos' | 'grasa') =>
          comidas.reduce((s, c) => s + c.totales[k], 0);
        return {
          fecha: d.fecha,
          comidas,
          kcal: suma('kcal'),
          proteina: suma('proteina'),
          carbohidratos: suma('carbohidratos'),
          grasa: suma('grasa'),
        };
      })
      .filter((d) => d.comidas.length > 0)
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
  });

  /** Medias por día con comidas (kcal y macros), días registrados y comidas, de lo que se ve. */
  readonly resumen = computed(() => {
    const dias = this.diasVisibles();
    const n = dias.length;
    const media = (k: 'kcal' | 'proteina' | 'carbohidratos' | 'grasa') =>
      n ? dias.reduce((s, d) => s + d[k], 0) / n : 0;
    return {
      diasRegistrados: n,
      comidas: dias.reduce((s, d) => s + d.comidas.length, 0),
      mediaKcal: media('kcal'),
      mediaProteina: media('proteina'),
      mediaCarbohidratos: media('carbohidratos'),
      mediaGrasa: media('grasa'),
    };
  });

  readonly hayFiltros = computed(() => this.filtros().tipo !== null || this.filtros().origenes.length > 0);

  /** Cambia los filtros. Solo se vuelve a pedir al servidor si cambian las fechas o el tipo. */
  aplicarFiltros(nuevos: FiltrosHistorial): void {
    const antes = this.filtros();
    this.filtros.set(nuevos);
    if (nuevos.desde !== antes.desde || nuevos.hasta !== antes.hasta || nuevos.tipo !== antes.tipo) this.cargar();
  }

  cargar(): void {
    this.peticion?.unsubscribe();
    this.peticionMas?.unsubscribe();
    this.cargandoMas.set(false);
    const { desde, hasta, tipo } = this.filtros();
    this.desdeCargado.set(desde);
    this.estado.set('cargando');
    this.error.set(null);
    this.finHistorial.set(false);
    this.peticion = this.pedir(desde, hasta, tipo)
      .pipe(
        // Sin comidas en el rango: ¿es que no hay ninguna todavía? (estado vacío inicial).
        switchMap((dias) =>
          tieneComidas(dias)
            ? of({ dias, sinHistorial: false })
            : this.alimentos.recientes().pipe(
                map((recientes) => ({ dias, sinHistorial: recientes.length === 0 })),
                catchError(() => of({ dias, sinHistorial: false })),
              ),
        ),
      )
      .subscribe({
        next: ({ dias, sinHistorial }) => {
          this.dias.set(dias);
          this.sinHistorial.set(sinHistorial);
          this.estado.set('listo');
        },
        error: (e: unknown) => {
          const error = aApiError(e);
          this.error.set(error.detalle);
          this.tipoError.set(tipoError(error));
          this.estado.set('error');
        },
      });
  }

  /**
   * Amplía el rango 30 días hacia atrás. Si esos 30 días no tienen comidas, busca hasta un año más
   * atrás: con alguna, salta el hueco y carga los 30 días que acaban en la más reciente; sin
   * ninguna, marca el final del historial. Devuelve el error, si lo hay, para avisar.
   */
  cargarMas(): Observable<void> {
    const hasta = sumarDias(this.desdeCargado(), -1);
    const desde = sumarDias(this.desdeCargado(), -DIAS_POR_TRAMO);
    const tipo = this.filtros().tipo;
    this.cargandoMas.set(true);
    return new Observable<void>((sub) => {
      this.peticionMas = this.pedir(desde, hasta, tipo)
        .pipe(
          switchMap((nuevos) => {
            if (tieneComidas(nuevos)) return of({ nuevos, desde, fin: false });
            const inicioSondeo = sumarDias(desde, -DIAS_SONDEO);
            return this.pedir(inicioSondeo, sumarDias(desde, -1), tipo).pipe(
              map((antiguos) => {
                const fechas = antiguos.filter((d) => d.comidas.length).map((d) => d.fecha);
                // Sin nada en el año anterior: final del historial (el periodo visible no se alarga).
                if (!fechas.length) return { nuevos, desde, fin: true };
                const masReciente = fechas.reduce((a, b) => (a > b ? a : b));
                const nuevoDesde = sumarDias(masReciente, -(DIAS_POR_TRAMO - 1));
                return { nuevos: antiguos.filter((d) => d.fecha >= nuevoDesde), desde: nuevoDesde, fin: false };
              }),
            );
          }),
        )
        .subscribe({
          next: ({ nuevos, desde: nuevoDesde, fin }) => {
            this.dias.update((dias) => fusionar(dias, nuevos));
            this.desdeCargado.set(nuevoDesde);
            this.finHistorial.set(fin);
            this.cargandoMas.set(false);
            sub.next();
            sub.complete();
          },
          error: (e: unknown) => {
            this.cargandoMas.set(false);
            sub.error(e);
          },
        });
      return () => this.peticionMas?.unsubscribe();
    });
  }

  /** Quita una comida al momento (al eliminarla). */
  quitar(id: string): void {
    this.dias.update((dias) =>
      dias.map((d) =>
        d.comidas.some((c) => c.id === id) ? { ...d, comidas: d.comidas.filter((c) => c.id !== id) } : d,
      ),
    );
  }

  /**
   * Añade una comida (duplicada, recuperada o devuelta tras un error) si cae en el rango cargado y
   * cumple el filtro de tipo. Se coloca en su día por hora.
   */
  insertar(comida: RegistroComidaResponse): void {
    const { hasta, tipo } = this.filtros();
    if (comida.fecha < this.desdeCargado() || comida.fecha > hasta) return;
    if (tipo && comida.tipoComida !== tipo) return;
    this.dias.update((dias) => fusionar(dias, [{ fecha: comida.fecha, comidas: [comida], totales: comida.totales }]));
  }

  /**
   * GET /comidas en tramos de como mucho 92 días (tras varios "Cargar más" el rango puede ser mayor).
   */
  private pedir(desde: string, hasta: string, tipo: TipoComida | null): Observable<ComidasDiaResponse[]> {
    const tramos: Observable<ComidasDiaResponse[]>[] = [];
    for (let fin = hasta; fin >= desde; fin = sumarDias(fin, -MAX_DIAS_HISTORIAL)) {
      const inicio = sumarDias(fin, -(MAX_DIAS_HISTORIAL - 1));
      tramos.push(this.comidasService.historial(inicio < desde ? desde : inicio, fin, tipo));
    }
    return tramos.length ? forkJoin(tramos).pipe(map((r) => r.flat())) : of([]);
  }
}

/** Une días por fecha, sin repetir comidas, con las de cada día ordenadas por hora. */
function fusionar(dias: ComidasDiaResponse[], nuevos: ComidasDiaResponse[]): ComidasDiaResponse[] {
  const porFecha = new Map(dias.map((d) => [d.fecha, d]));
  for (const nuevo of nuevos) {
    const actual = porFecha.get(nuevo.fecha);
    if (!actual) {
      porFecha.set(nuevo.fecha, nuevo);
      continue;
    }
    const ids = new Set(actual.comidas.map((c) => c.id));
    const comidas = [...actual.comidas, ...nuevo.comidas.filter((c) => !ids.has(c.id))].sort((a, b) =>
      (a.hora ?? '99').localeCompare(b.hora ?? '99'),
    );
    porFecha.set(nuevo.fecha, { ...actual, comidas });
  }
  return [...porFecha.values()];
}
