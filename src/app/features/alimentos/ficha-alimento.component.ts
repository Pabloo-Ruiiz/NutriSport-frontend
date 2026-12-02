import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input, numberAttribute } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { Alergeno, AlimentoResponse } from '@core/models';
import { ETIQUETAS_ALERGENO, ETIQUETAS_PREPARACION } from '@core/models/etiquetas';
import { formatearNumero } from '@shared/pipes/formato';
import { NsNutritionFactsComponent } from '@shared/ui/data/nutrition-facts.component';
import { NsSourceBadgeComponent } from '@shared/ui/data/source-badge.component';
import { NsSourcesNoteComponent } from '@shared/ui/data/sources-note.component';
import { NsBadgeComponent } from '@shared/ui/feedback/badge.component';
import { repartoMacros } from '../comidas/componentes/reparto-macros';
import { ICONOS_ALERGENO } from './iconos-alergeno';

/** Alérgenos de origen animal: con alguno, el alimento no puede ser vegano. */
const ANIMALES: readonly Alergeno[] = ['LACTEOS', 'HUEVOS', 'PESCADO', 'CRUSTACEOS', 'MOLUSCOS'];
/** Pescado y marisco: con alguno, no puede ser vegetariano (sí pescetariano). */
const DEL_MAR: readonly Alergeno[] = ['PESCADO', 'CRUSTACEOS', 'MOLUSCOS'];

export interface Aptitud {
  clave: string;
  icono: string;
  si: boolean;
  texto: string;
  /** Por qué no es apta aunque el dato diga que sí (p. ej. "Contiene huevos"). */
  motivo: string | null;
  /** La lactosa marcada es un aviso, no una aptitud que falte. */
  aviso?: boolean;
}

/**
 * Aptitudes coherentes con los alérgenos declarados: si el alimento contiene lácteos, huevos,
 * pescado o marisco no se muestra como vegano, y con pescado o marisco tampoco como vegetariano,
 * aunque el dato guardado diga lo contrario (se explica el motivo). La cadena se mantiene: sin
 * pescetariano no hay vegetariano, y sin vegetariano no hay vegano.
 */
export function aptitudesCoherentes(a: AlimentoResponse): Aptitud[] {
  const lista = (alergenos: readonly Alergeno[]) => a.alergenosContiene.filter((x) => alergenos.includes(x));
  const motivo = (alergenos: Alergeno[]) =>
    alergenos.length
      ? `Contiene ${alergenos.map((x) => ETIQUETAS_ALERGENO[x].toLocaleLowerCase('es')).join(', ')}`
      : null;

  const pescetariano = a.aptoPescetariano;
  const delMar = lista(DEL_MAR);
  const vegetariano = a.aptoVegetariano && pescetariano && !delMar.length;
  const animales = lista(ANIMALES);
  const vegano = a.aptoVegano && vegetariano && !animales.length;

  return [
    {
      clave: 'vegano',
      icono: 'vegan',
      si: vegano,
      texto: vegano ? 'Apto para veganos' : 'No apto para veganos',
      motivo: a.aptoVegano && !vegano ? (motivo(animales) ?? 'No es apto para vegetarianos') : null,
    },
    {
      clave: 'vegetariano',
      icono: 'salad',
      si: vegetariano,
      texto: vegetariano ? 'Apto para vegetarianos' : 'No apto para vegetarianos',
      motivo: a.aptoVegetariano && !vegetariano ? (motivo(delMar) ?? 'No es apto para pescetarianos') : null,
    },
    {
      clave: 'pescetariano',
      icono: 'fish',
      si: pescetariano,
      texto: pescetariano ? 'Apto para pescetarianos' : 'No apto para pescetarianos',
      motivo: null,
    },
    {
      clave: 'lactosa',
      icono: 'milk',
      si: !a.contieneLactosa,
      texto: a.contieneLactosa ? 'Contiene lactosa' : 'Sin lactosa',
      motivo: !a.contieneLactosa && a.alergenosContiene.includes('LACTEOS') ? 'Lleva lácteos sin lactosa' : null,
      aviso: a.contieneLactosa,
    },
  ];
}

/**
 * Ficha de un alimento (GET /alimentos/{id}, DESIGN.md «Mis alimentos» › «Ficha nutricional»), en
 * cuatro bloques: información general (fuente, categoría, preparación y verificación), valores
 * nutricionales por 100 g/ml (energía y macros destacados, tabla completa y porciones caseras),
 * alérgenos (contiene, trazas, restricciones del usuario y si están revisados) y aptitudes.
 *
 *   <app-ficha-alimento [alimento]="detalle" [restringidos]="misAlergias" />
 */
@Component({
  selector: 'app-ficha-alimento',
  imports: [
    LucideDynamicIcon,
    NsBadgeComponent,
    NsNutritionFactsComponent,
    NsSourceBadgeComponent,
    NsSourcesNoteComponent,
  ],
  templateUrl: './ficha-alimento.component.html',
  styleUrls: ['./ficha-alimento.component.scss', './ficha-alimento-alergenos.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaAlimentoComponent {
  readonly alimento = input.required<AlimentoResponse>();
  /** Alérgenos que el usuario tiene restringidos (se destacan). */
  readonly restringidos = input<readonly Alergeno[]>([]);
  /** Nivel del nombre como encabezado (los apartados van un nivel por debajo). */
  readonly nivelTitulo = input(2, { transform: numberAttribute });
  /** false dentro de un panel que ya muestra el nombre en su cabecera. */
  readonly mostrarNombre = input(true, { transform: booleanAttribute });

  protected readonly formatear = formatearNumero;
  protected readonly unidad = computed(() => (this.alimento().unidadBase === 'ML' ? 'ml' : 'g'));
  protected readonly preparacion = computed(() => {
    const p = this.alimento().preparacion;
    return p ? ETIQUETAS_PREPARACION[p] : null;
  });

  protected readonly macros = computed(() => {
    const a = this.alimento();
    const r = repartoMacros({ proteina: a.proteinas100, carbohidratos: a.carbohidratos100, grasa: a.grasas100 });
    return [
      { clave: 'p', nombre: 'Proteínas', icono: 'dumbbell', gramos: a.proteinas100, pct: r.proteina },
      { clave: 'hc', nombre: 'Hidratos', icono: 'wheat', gramos: a.carbohidratos100, pct: r.carbohidratos },
      { clave: 'g', nombre: 'Grasas', icono: 'droplet', gramos: a.grasas100, pct: r.grasa },
    ];
  });

  protected readonly contiene = computed(() => {
    const restringidos = this.restringidos();
    return this.alimento().alergenosContiene.map((alergeno) => ({
      alergeno,
      nombre: ETIQUETAS_ALERGENO[alergeno],
      icono: ICONOS_ALERGENO[alergeno],
      restringido: restringidos.includes(alergeno),
    }));
  });

  protected readonly hayRestringidos = computed(() => this.contiene().some((x) => x.restringido));

  protected readonly trazas = computed(() =>
    this.alimento().alergenosTrazas.map((alergeno) => ({
      alergeno,
      nombre: ETIQUETAS_ALERGENO[alergeno],
      icono: ICONOS_ALERGENO[alergeno],
    })),
  );

  protected readonly aptitudes = computed(() => aptitudesCoherentes(this.alimento()));

  protected kcalPorcion(gramos: number): string {
    return formatearNumero((this.alimento().kcal100 * gramos) / 100);
  }
}
