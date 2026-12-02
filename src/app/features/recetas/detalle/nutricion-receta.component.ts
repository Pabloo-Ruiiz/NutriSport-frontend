import { LucideDynamicIcon } from '@lucide/angular';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import type { Alergeno, RecetaResponse } from '@core/models';
import { formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsAllergenListComponent } from '@shared/ui/data/allergen-list.component';
import { NsCalcStatusComponent } from '@shared/ui/data/calc-status.component';
import { NsProgressBarComponent } from '@shared/ui/data/progress-bar.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsDisclaimerComponent } from '@shared/ui/feedback/disclaimer.component';
import { NsDialogService } from '@shared/ui/overlay/dialog.service';
import { DesgloseNutricionComponent, type DesgloseNutricionData } from './desglose-nutricion.component';

interface Cifra {
  clave: 'kcal' | 'protein' | 'carbs' | 'fat';
  valor: string;
  etiqueta: string;
  /** % de la energía que aporta el macro (null en las kcal). */
  pct: number | null;
}

/**
 * Nutrición calculada de una receta (DESIGN.md §7.22): kcal, proteínas, hidratos y grasas por
 * ración ("≈" si el cálculo es aproximado; sin cifras si es incompleto), estado y completitud del
 * cálculo, compatibilidad con las restricciones, alérgenos derivados de los ingredientes, aviso
 * orientativo y enlace al desglose por ingrediente.
 */
@Component({
  selector: 'app-nutricion-receta',
  imports: [
    LucideDynamicIcon,
    NsAlertComponent,
    NsAllergenListComponent,
    NsButtonComponent,
    NsCalcStatusComponent,
    NsDisclaimerComponent,
    NsProgressBarComponent,
  ],
  templateUrl: './nutricion-receta.component.html',
  styleUrl: './nutricion-receta.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NutricionRecetaComponent {
  private readonly dialogos = inject(NsDialogService);

  readonly receta = input.required<RecetaResponse>();
  /** Nivel de los títulos según la jerarquía de la página. */
  readonly nivelTitulo = input<3 | 4>(3);

  protected readonly aproximado = computed(() => this.receta().estadoNutricional === 'APROXIMADO');
  protected readonly incompleto = computed(() => this.receta().estadoNutricional === 'INCOMPLETO');

  protected readonly cifras = computed<Cifra[] | null>(() => {
    const n = this.receta().nutricionRacion;
    if (!n || this.incompleto()) return null;
    const prefijo = this.aproximado() ? '≈ ' : '';
    const g = (v: number) => prefijo + formatearNumero(v, v < 10 && !Number.isInteger(v) ? 1 : 0);
    const energia = n.proteinas * 4 + n.carbohidratos * 4 + n.grasas * 9;
    const pct = (kcal: number) => (energia > 0 ? Math.round((kcal / energia) * 100) : 0);
    return [
      { clave: 'kcal', valor: g(n.kcal), etiqueta: 'kcal', pct: null },
      { clave: 'protein', valor: g(n.proteinas) + ' g', etiqueta: 'Proteínas', pct: pct(n.proteinas * 4) },
      { clave: 'carbs', valor: g(n.carbohidratos) + ' g', etiqueta: 'Hidratos', pct: pct(n.carbohidratos * 4) },
      { clave: 'fat', valor: g(n.grasas) + ' g', etiqueta: 'Grasas', pct: pct(n.grasas * 9) },
    ];
  });

  /** El estado del cálculo en una frase que entiende cualquiera. */
  protected readonly explicacion = computed(() => {
    switch (this.receta().estadoNutricional) {
      case 'COMPLETO':
        return 'Calculado con todos los ingredientes y sus pesos exactos.';
      case 'APROXIMADO':
        return 'Valores aproximados: algún ingrediente se ha medido en tazas o unidades, o pesa muy poco (especias).';
      default:
        return 'Faltan datos de algunos ingredientes: estas cifras no serían fiables.';
    }
  });
  protected readonly iconoCalculo = computed(() =>
    this.receta().estadoNutricional === 'COMPLETO'
      ? 'circle-check'
      : this.receta().estadoNutricional === 'APROXIMADO'
        ? 'info'
        : 'triangle-exclamation-point',
  );

  protected readonly subtitulo = computed(() => {
    const { raciones, racionesSupuestas } = this.receta();
    const texto = `${raciones} ${raciones === 1 ? 'ración' : 'raciones'}`;
    return `Por ración · ${texto}${racionesSupuestas ? ' supuestas' : ''}`;
  });

  protected readonly completitud = computed(() => this.receta().completitudPct);
  protected readonly resueltos = computed(() => {
    const ingredientes = this.receta().ingredientes;
    const conDatos = ingredientes.filter((i) => i.estadoConversion !== 'SIN_DATOS').length;
    return `Con datos: ${conDatos} de ${ingredientes.length} ingredientes`;
  });

  protected readonly alergenos = computed(() => this.receta().alergenos as Alergeno[]);

  protected verDesglose(): void {
    const { id, raciones } = this.receta();
    this.dialogos.open<DesgloseNutricionComponent, unknown, DesgloseNutricionData>(DesgloseNutricionComponent, {
      titulo: 'Cómo se calcula',
      size: 'lg',
      data: { id, raciones },
    });
  }
}
