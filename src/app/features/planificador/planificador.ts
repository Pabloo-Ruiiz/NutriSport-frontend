// Funciones puras del planificador (DESIGN.md §7.10): no calculan nutrientes, solo ordenan y
// agrupan lo que devuelve el servidor.
import type { ComidaPlanificadaResponse, DiaMenuResponse, MenuResponse, TipoComida } from '@core/models';
import { FRANJAS_ELEGIBLES } from '@core/util/franjas';
import { desdeFechaApi, lunesDeLaSemana, rangoDias, sumarDias } from '@core/util/fechas';
import { ETIQUETAS_TIPO_COMIDA } from '@core/models/etiquetas';
import { formatearNumero } from '@shared/pipes/formato';

/** Franjas que siempre tienen fila en la rejilla; el resto, solo si hay comidas de ese tipo. */
export const FRANJAS_FIJAS: readonly TipoComida[] = ['DESAYUNO', 'COMIDA', 'MERIENDA', 'CENA'];

/** Una columna de la semana: la fecha y su día del menú (null si el menú no cubre ese día). */
export interface ColumnaSemana {
  fecha: string;
  dia: DiaMenuResponse | null;
}

const MES = new Intl.DateTimeFormat('es-ES', { month: 'short' });
const DIA_SEMANA = new Intl.DateTimeFormat('es-ES', { weekday: 'short' });

const mes = (fecha: string) => MES.format(desdeFechaApi(fecha)).replace('.', '');

/** "23–29 nov 2026", "30 nov – 6 dic 2026" y, si cambia el año, "28 dic 2026 – 3 ene 2027". */
export function etiquetaSemana(lunes: string): string {
  const domingo = sumarDias(lunes, 6);
  const dia = (f: string) => Number(f.slice(8, 10));
  if (lunes.slice(0, 4) !== domingo.slice(0, 4))
    return `${dia(lunes)} ${mes(lunes)} ${lunes.slice(0, 4)} – ${dia(domingo)} ${mes(domingo)} ${domingo.slice(0, 4)}`;
  if (lunes.slice(5, 7) !== domingo.slice(5, 7))
    return `${dia(lunes)} ${mes(lunes)} – ${dia(domingo)} ${mes(domingo)} ${domingo.slice(0, 4)}`;
  return `${dia(lunes)}–${dia(domingo)} ${mes(domingo)} ${domingo.slice(0, 4)}`;
}

/** "Lun" para la cabecera de cada día. */
export function diaSemanaCorto(fecha: string): string {
  const texto = DIA_SEMANA.format(desdeFechaApi(fecha)).replace('.', '');
  return texto.charAt(0).toLocaleUpperCase('es-ES') + texto.slice(1);
}

/** Las 7 fechas de la semana de `lunes` con el día del menú que cae en cada una. */
export function columnasSemana(menu: MenuResponse | null, lunes: string): ColumnaSemana[] {
  const porFecha = new Map((menu?.dias ?? []).map((d) => [d.fecha, d]));
  return rangoDias(lunes, sumarDias(lunes, 6)).map((fecha) => ({ fecha, dia: porFecha.get(fecha) ?? null }));
}

/** Franja de una comida: sin tipo cuenta como OTRO. */
export function franjaDe(comida: Pick<ComidaPlanificadaResponse, 'tipoComida'>): TipoComida {
  return comida.tipoComida ?? 'OTRO';
}

/** Orden de las filas: el del día, como el reparto del backend (pre/post-entreno antes de la cena). */
const ORDEN_FILAS: readonly TipoComida[] = [...FRANJAS_ELEGIBLES, 'OTRO'];

/**
 * Filas de la rejilla, en el orden del día (ORDEN_FILAS): las franjas del perfil del usuario (o, si
 * no se conocen, Desayuno, Comida, Merienda y Cena) siempre; las demás solo si algún día de `dias`
 * tiene comidas de ese tipo (p. ej. de antes de cambiar las franjas).
 */
export function franjasVisibles(
  dias: readonly (DiaMenuResponse | null)[],
  fijas: readonly TipoComida[] = FRANJAS_FIJAS,
): TipoComida[] {
  const conComidas = new Set(dias.flatMap((d) => d?.comidas.map(franjaDe) ?? []));
  return ORDEN_FILAS.filter((t) => fijas.includes(t) || conComidas.has(t));
}

/** Comidas de una franja en un día, en el orden del servidor. */
export function comidasDeFranja(dia: DiaMenuResponse | null, franja: TipoComida): ComidaPlanificadaResponse[] {
  return dia?.comidas.filter((c) => franjaDe(c) === franja) ?? [];
}

/**
 * Fecha de inicio propuesta al generar: para un menú semanal, el lunes (`hoy` si es lunes, si no el
 * siguiente); para uno diario, `hoy`. Si se indica `preferida` y no es anterior a hoy, se usa esa
 * (en semanal, su lunes, si no queda en el pasado).
 */
export function fechaInicioSugerida(tipo: 'DIARIO' | 'SEMANAL', hoy: string, preferida?: string | null): string {
  const proximoLunes = lunesDeLaSemana(hoy) === hoy ? hoy : sumarDias(lunesDeLaSemana(hoy), 7);
  if (tipo === 'DIARIO') return preferida && preferida >= hoy ? preferida : hoy;
  if (preferida) {
    const lunes = lunesDeLaSemana(preferida);
    if (lunes >= hoy) return lunes;
  }
  return proximoLunes;
}

/** Diferencia con signo: "+20", "−10", "±0" (signo menos tipográfico). */
export function formatearDelta(valor: number, decimales = 0): string {
  const redondeado = Number(valor.toFixed(decimales));
  if (redondeado === 0) return '±0';
  return `${redondeado > 0 ? '+' : '−'}${formatearNumero(Math.abs(redondeado), decimales)}`;
}

// ---- «Por qué este menú»: explicación en bloques con los datos reales del menú

/** La explicación guardada, separada en el texto y los avisos del motor (sin respuestas técnicas). */
export interface ExplicacionMenu {
  texto: string | null;
  avisos: string[];
}

/**
 * Separa la explicación del servidor en el párrafo y la lista de avisos ("Avisos:\n- …"). Un texto
 * técnico (p. ej. la respuesta del modo simulado de la IA, entre corchetes) no se muestra.
 */
export function separarExplicacion(explicacion: string | null): ExplicacionMenu {
  if (!explicacion) return { texto: null, avisos: [] };
  const [parrafo, ...resto] = explicacion.split(/\n*Avisos:\n/);
  const avisos = resto
    .join('\n')
    .split('\n')
    .map((l) => l.replace(/^-\s*/, '').trim())
    .filter(Boolean)
    // Avisos antiguos con la fecha delante ("30/11/2026: …"): sin la fecha y sin repetir.
    .map((l) => l.replace(/^\d{2}\/\d{2}\/\d{4}:\s*/, ''));
  const texto = parrafo.trim();
  return {
    texto: !texto || texto.startsWith('[') ? null : texto,
    avisos: [...new Set(avisos)],
  };
}

export type TonoBloque = 'ok' | 'aviso' | 'info';

export interface BloqueExplicacion {
  clave: string;
  icono: string;
  titulo: string;
  texto: string;
  tono: TonoBloque;
  /** 0–100 para la barra del bloque (opcional). */
  valor?: number;
}

export interface DesviacionDia {
  fecha: string;
  planificado: number;
  objetivo: number;
  pct: number;
  causa: string;
}

const media = (valores: number[]) => (valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : 0);

/**
 * Bloques de «Por qué este menú» calculados con los datos del menú (nada inventado): ajuste de la
 * energía, proteína, entrenos, variedad y franjas; y los días fuera del ±10 % con su causa.
 */
export function analizarMenu(
  menu: MenuResponse,
  fijas: readonly TipoComida[] = FRANJAS_FIJAS,
): { bloques: BloqueExplicacion[]; desviaciones: DesviacionDia[] } {
  const n = (v: number) => formatearNumero(v);
  const conObjetivo = menu.dias.filter((d) => d.objetivo);
  const bloques: BloqueExplicacion[] = [];

  // Energía
  const objetivoKcal = media(conObjetivo.map((d) => d.objetivo!.total.kcal));
  const ajuste = menu.resumen.ajustePorcentaje;
  const enRango = ajuste >= 90 && ajuste <= 110;
  bloques.push({
    clave: 'energia',
    icono: 'goal',
    titulo: 'Energía ajustada a tu objetivo',
    texto: objetivoKcal
      ? `De media ${n(menu.resumen.mediaKcal)} kcal al día frente a ${n(objetivoKcal)} kcal de objetivo (${n(ajuste)} %).` +
        (enRango ? ' Dentro del margen de ±10 %.' : ' Fuera del margen de ±10 %: mira los días señalados abajo.')
      : `De media ${n(menu.resumen.mediaKcal)} kcal al día.`,
    tono: !objetivoKcal || enRango ? 'ok' : 'aviso',
    valor: Math.min(100, ajuste),
  });

  // Proteína
  const objetivoProteina = media(conObjetivo.map((d) => d.objetivo!.total.proteina));
  if (objetivoProteina) {
    const pct = Math.round((menu.resumen.proteinaMedia / objetivoProteina) * 100);
    bloques.push({
      clave: 'proteina',
      icono: 'dumbbell',
      titulo: 'Proteína para tu rendimiento',
      texto: `${n(menu.resumen.proteinaMedia)} g al día de media para un objetivo de ${n(objetivoProteina)} g (${pct} %).`,
      tono: pct >= 85 && pct <= 115 ? 'ok' : 'aviso',
      valor: Math.min(100, pct),
    });
  }

  // Entrenos
  const entreno = menu.dias.filter((d) => d.diaEntreno);
  const descanso = menu.dias.filter((d) => !d.diaEntreno);
  if (entreno.length && descanso.length) {
    const kcalE = media(entreno.map((d) => d.planificado.kcal));
    const kcalD = media(descanso.map((d) => d.planificado.kcal));
    const hcE = media(entreno.map((d) => d.planificado.carbohidratos));
    const hcD = media(descanso.map((d) => d.planificado.carbohidratos));
    bloques.push({
      clave: 'entreno',
      icono: 'activity',
      titulo: `${entreno.length} ${entreno.length === 1 ? 'día' : 'días'} de entreno`,
      texto:
        `Esos días el objetivo suma el gasto del ejercicio: ${n(kcalE)} kcal y ${n(hcE)} g de hidratos de media, ` +
        `frente a ${n(kcalD)} kcal y ${n(hcD)} g los días de descanso.`,
      tono: 'info',
    });
  } else {
    bloques.push({
      clave: 'entreno',
      icono: 'activity',
      titulo: entreno.length ? 'Todos los días con entreno' : 'Sin entrenos planificados',
      texto: entreno.length
        ? 'Todos los días tienen entrenamiento, con su gasto sumado al objetivo.'
        : 'Todos los días tienen el mismo objetivo. Si planificas entrenamientos, el menú subirá la energía esos días.',
      tono: 'info',
    });
  }

  // Variedad
  const comidas = menu.dias.flatMap((d) => d.comidas);
  if (comidas.length) {
    const usos = new Map<string, { nombre: string; veces: number }>();
    for (const c of comidas) {
      const clave = c.receta.id ?? c.receta.nombre;
      const actual = usos.get(clave);
      usos.set(clave, { nombre: c.receta.nombre, veces: (actual?.veces ?? 0) + 1 });
    }
    const masUsada = [...usos.values()].sort((a, b) => b.veces - a.veces)[0];
    bloques.push({
      clave: 'variedad',
      icono: 'chef-hat',
      titulo: `${usos.size} recetas distintas`,
      texto:
        `${comidas.length} comidas en total.` +
        (masUsada.veces > 1
          ? ` La que más se repite es «${masUsada.nombre}» (${masUsada.veces} veces).`
          : ' Ninguna se repite.'),
      tono: masUsada.veces > Math.max(3, Math.ceil(menu.dias.length / 2)) ? 'aviso' : 'ok',
    });
  }

  // Franjas cubiertas
  const huecos = menu.dias.flatMap((d) =>
    fijas.filter((f) => !d.comidas.some((c) => franjaDe(c) === f)).map((f) => ({ fecha: d.fecha, franja: f })),
  );
  bloques.push({
    clave: 'franjas',
    icono: 'utensils',
    titulo: huecos.length ? 'Comidas sin cubrir' : 'Todas tus comidas cubiertas',
    texto: huecos.length
      ? `${huecos.length} ${huecos.length === 1 ? 'comida se ha quedado' : 'comidas se han quedado'} sin receta ` +
        'compatible. Añade una receta en la franja vacía o revisa tus preferencias.'
      : `${fijas.length} comidas al día durante ${menu.dias.length} ${menu.dias.length === 1 ? 'día' : 'días'}, ` +
        'como tienes en tu perfil.',
    tono: huecos.length ? 'aviso' : 'ok',
  });

  // Desviaciones reales por día (fuera de ±10 %), con su causa si se conoce
  const desviaciones: DesviacionDia[] = conObjetivo
    .filter((d) => d.porcentajeObjetivo < 90 || d.porcentajeObjetivo > 110)
    .map((d) => {
      const vacias = fijas.filter((f) => !d.comidas.some((c) => franjaDe(c) === f));
      const consumidas = d.comidas.filter((c) => c.consumida).length;
      const causa = vacias.length
        ? `Falta ${vacias.map((f) => ETIQUETAS_TIPO_COMIDA[f].toLocaleLowerCase('es-ES')).join(' y ')} por no haber recetas compatibles.`
        : consumidas
          ? 'Incluye comidas ya registradas, que no se cambian al regenerar.'
          : 'Es la combinación de recetas compatibles más cercana al objetivo.';
      return {
        fecha: d.fecha,
        planificado: d.planificado.kcal,
        objetivo: d.objetivo!.total.kcal,
        pct: d.porcentajeObjetivo,
        causa,
      };
    });

  return { bloques, desviaciones };
}
