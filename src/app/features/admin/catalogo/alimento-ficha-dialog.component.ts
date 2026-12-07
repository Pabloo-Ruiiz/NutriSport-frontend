import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { AlimentoResponse } from '@core/models';
import { ETIQUETAS_ALERGENO } from '@core/models/etiquetas';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsSourceBadgeComponent } from '@shared/ui/data/source-badge.component';
import { DialogShellComponent } from '@shared/ui/overlay/dialog-shell.component';
import { cifra, unidad100 } from './alimentos-admin';
import { BloqueAlimentoComponent } from './componentes/bloque-alimento.component';
import { IdentidadAlimentoComponent } from './componentes/identidad-alimento.component';

export interface AlimentoFichaData {
  alimento: AlimentoResponse;
}

/** Lo que pide la ficha al cerrarse: editar o revisar los alérgenos de este alimento. */
export type AccionFicha = 'editar' | 'revisar';

/**
 * Ficha de un alimento (consulta, solo lectura), con la misma cabecera de identidad y los mismos
 * bloques que la revisión de alérgenos y el formulario de edición: valores por 100 g/ml (cuatro
 * macros y cuatro secundarios en las mismas columnas); tres bloques gemelos de tres filas
 * (alérgenos, dietas, origen y verificación); raciones caseras. Sin revisar, que no haya alérgenos
 * declarados se muestra «Sin confirmar», nunca «Ninguno». Se cierra sin valor o con la acción elegida («Editar», «Revisar
 * alérgenos»).
 */
@Component({
  selector: 'app-alimento-ficha-dialog',
  imports: [
    BloqueAlimentoComponent,
    DialogShellComponent,
    IdentidadAlimentoComponent,
    LucideDynamicIcon,
    NsButtonComponent,
    NsSourceBadgeComponent,
  ],
  templateUrl: './alimento-ficha-dialog.component.html',
  styleUrl: './alimento-ficha-dialog.component.scss',
  host: { class: 'ns-ventana-alimento' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlimentoFichaDialogComponent {
  protected readonly ref = inject<DialogRef<AccionFicha>>(DialogRef);
  protected readonly a = inject<AlimentoFichaData>(DIALOG_DATA).alimento;

  protected readonly cifra = cifra;
  protected readonly unidad = unidad100(this.a);
  protected readonly unidadBase = this.a.unidadBase === 'ML' ? 'ml' : 'g';
  protected readonly contiene = this.a.alergenosContiene.map((x) => ETIQUETAS_ALERGENO[x]);
  protected readonly trazas = this.a.alergenosTrazas.map((x) => ETIQUETAS_ALERGENO[x]);
  protected readonly macros = [
    { clave: 'kcal', etiqueta: 'Energía', icono: 'flame', valor: this.a.kcal100, unidad: 'kcal' },
    { clave: 'proteinas', etiqueta: 'Proteínas', icono: 'dumbbell', valor: this.a.proteinas100, unidad: 'g' },
    { clave: 'hidratos', etiqueta: 'Hidratos', icono: 'wheat', valor: this.a.carbohidratos100, unidad: 'g' },
    { clave: 'grasas', etiqueta: 'Grasas', icono: 'droplet', valor: this.a.grasas100, unidad: 'g' },
  ];
  protected readonly secundarios = [
    { etiqueta: 'Azúcares', valor: this.a.azucares100 },
    { etiqueta: 'Saturadas', valor: this.a.saturadas100 },
    { etiqueta: 'Fibra', valor: this.a.fibra100 },
    { etiqueta: 'Sal', valor: this.a.sal100 },
  ];
  protected readonly aptitudes = [
    { etiqueta: 'Vegano', apto: this.a.aptoVegano },
    { etiqueta: 'Vegetariano', apto: this.a.aptoVegetariano },
    { etiqueta: 'Pescetariano', apto: this.a.aptoPescetariano },
  ];
}
