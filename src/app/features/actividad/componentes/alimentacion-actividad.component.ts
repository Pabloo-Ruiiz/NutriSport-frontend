import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { Nutrientes, RelacionNutricionResponse } from '@core/models';
import { formatearNumero } from '@shared/pipes/formato';

interface Lado {
  valor: number;
  objetivo: number;
  /** % del objetivo (para la barra, tope 100). */
  pct: number;
  texto: string;
}

interface Medida {
  clave: 'kcal' | 'carbohidratos' | 'proteina';
  nombre: string;
  unidad: string;
  icono: string;
  entreno: Lado;
  descanso: Lado;
}

const MEDIDAS: Pick<Medida, 'clave' | 'nombre' | 'unidad' | 'icono'>[] = [
  { clave: 'kcal', nombre: 'Energía', unidad: 'kcal', icono: 'flame' },
  { clave: 'carbohidratos', nombre: 'Hidratos', unidad: 'g', icono: 'wheat' },
  { clave: 'proteina', nombre: 'Proteína', unidad: 'g', icono: 'dumbbell' },
];

/**
 * «Alimentación y actividad» en /actividad (GET /entrenamientos/relacion-nutricion, últimas 4
 * semanas): media diaria consumida frente al objetivo en días de entreno y de descanso (energía,
 * hidratos y proteína) y las sesiones con ≥ 25 g de proteína en las 2 h siguientes, en un anillo.
 * /estadisticas usa su propia tarjeta (`app-entreno-descanso`).
 */
@Component({
  selector: 'app-alimentacion-actividad',
  imports: [LucideDynamicIcon],
  templateUrl: './alimentacion-actividad.component.html',
  styleUrl: './alimentacion-actividad.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlimentacionActividadComponent {
  readonly relacion = input.required<RelacionNutricionResponse | null>();

  protected readonly subtitulo = computed(() => {
    const r = this.relacion();
    if (!r) return 'Media diaria';
    const d = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`;
    return `Media diaria · ${d(r.diasEntreno)} de entreno, ${d(r.diasDescanso)} de descanso`;
  });

  protected readonly medidas = computed<Medida[]>(() => {
    const r = this.relacion();
    if (!r) return [];
    const lado = (media: Nutrientes, objetivo: Nutrientes | null, clave: keyof Nutrientes, unidad: string): Lado => {
      const valor = Math.round(media[clave]);
      const obj = Math.round(objetivo?.[clave] ?? 0);
      const pct = obj > 0 ? Math.round((valor / obj) * 100) : 100;
      const texto = `${formatearNumero(valor)}${obj ? ' / ' + formatearNumero(obj) : ''} ${unidad}`;
      return { valor, objetivo: obj, pct, texto };
    };
    return MEDIDAS.map((m) => ({
      ...m,
      entreno: lado(r.mediaEntreno, r.objetivoEntreno, m.clave, m.unidad),
      descanso: lado(r.mediaDescanso, r.objetivoDescanso, m.clave, m.unidad),
    }));
  });

  /** % de sesiones con proteína post-entreno (para el anillo). */
  protected readonly pctPost = computed(() => {
    const r = this.relacion();
    return r?.sesiones ? Math.round((r.sesionesConProteinaPost / r.sesiones) * 100) : 0;
  });

  /** Circunferencia del anillo (r = 26). */
  protected readonly circunferencia = 2 * Math.PI * 26;
  protected readonly min = Math.min;
}
