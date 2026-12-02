import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { AlimentoRegistradoResponse, RegistroComidaResponse } from '@core/models';
import { formatearFecha, formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsBadgeComponent, type NsBadgeVariant } from '@shared/ui/feedback/badge.component';
import { NsDisclaimerComponent } from '@shared/ui/feedback/disclaimer.component';
import { NsPanelMarcaComponent } from '@shared/ui/overlay/panel-marca.component';
import { type NivelConfianza, badgeOrigen, etiquetaTipo, horaCorta, iconoTipo, nivelConfianza } from './comida-util';
import { type RepartoMacros, repartoMacros } from './reparto-macros';

export interface DetalleComidaData {
  comida: RegistroComidaResponse;
}

/** Cómo se cierra el detalle: sin valor, o con la acción elegida en el pie. */
export type ResultadoDetalleComida = { accion: 'editar' | 'duplicar'; comida: RegistroComidaResponse } | undefined;

/** Cantidades sin ceros de relleno: "1", "1,5", "0,25". */
const CANTIDAD = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });

const VARIANTES_CONFIANZA: Record<NivelConfianza, NsBadgeVariant> = {
  alta: 'success',
  media: 'warning',
  baja: 'error',
};

/** Radio y perímetro del anillo de energía (viewBox 0 0 120 120). */
const RADIO = 48;
const PERIMETRO = 2 * Math.PI * RADIO;

interface SegmentoAnillo {
  clase: string;
  dash: string;
  offset: number;
}

/**
 * Detalle de una comida (DESIGN.md «Comidas» › «Detalle de la comida»). Se abre con NsDialogService:
 *
 *   this.dialogos.open<DetalleComidaComponent, ResultadoDetalleComida, DetalleComidaData>(
 *     DetalleComidaComponent, { titulo: 'Detalle de la comida', size: 'lg', data: { comida } });
 *
 * Panel de marca: tipo, fecha, hora y procedencia; energía total con el anillo del reparto de los
 * macros; cada alimento con su cantidad, kcal, macros y peso en la comida; avisos y notas. En las de
 * foto, "Estimación IA" con la confianza de cada alimento detectado y el aviso orientativo.
 */
@Component({
  selector: 'app-detalle-comida',
  imports: [
    LucideDynamicIcon,
    NsAlertComponent,
    NsBadgeComponent,
    NsButtonComponent,
    NsDisclaimerComponent,
    NsPanelMarcaComponent,
  ],
  template: `
    <ns-panel-marca
      [icono]="icono"
      overline="Detalle de la comida"
      [titulo]="tipo"
      [subtitulo]="resumen"
      etiquetaCerrar="Cerrar el detalle"
    >
      <div class="ns-dc">
        <!-- Cuándo y de dónde -->
        <ul class="ns-dc__meta" role="list" aria-label="Datos de la comida">
          <li class="ns-dc__chip">
            <svg lucideIcon="calendar" [size]="14" aria-hidden="true"></svg>
            <span class="ns-dc__primera">{{ fecha }}</span>
          </li>
          @if (hora) {
            <li class="ns-dc__chip ns-tnum">
              <svg lucideIcon="clock" [size]="14" aria-hidden="true"></svg>
              {{ hora }}
            </li>
          }
          @if (origen; as origen) {
            <li>
              <ns-badge [variant]="origen.variant" [icon]="origen.icono">{{ origen.texto }}</ns-badge>
            </li>
          }
          @if (esFoto) {
            <li><ns-badge variant="ai" icon="sparkles">Estimación IA</ns-badge></li>
          }
        </ul>

        <!-- Energía y macros -->
        <section class="ns-dc__energia" aria-labelledby="ns-dc-energia">
          <h3 class="ns-sr-only" id="ns-dc-energia">Energía y macronutrientes</h3>
          <div class="ns-dc__anillo">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle class="ns-dc__anillo-fondo" cx="60" cy="60" [attr.r]="radio" />
              @for (s of segmentos; track s.clase) {
                <circle
                  [class]="'ns-dc__anillo-seg ' + s.clase"
                  cx="60"
                  cy="60"
                  [attr.r]="radio"
                  [attr.stroke-dasharray]="s.dash"
                  [attr.stroke-dashoffset]="s.offset"
                />
              }
            </svg>
            <p class="ns-dc__total">
              <span class="ns-dc__kcal ns-tnum">{{ n(comida.totales.kcal) }}</span>
              <span class="ns-dc__kcal-unidad">kcal</span>
            </p>
          </div>

          <ul class="ns-dc__macros" role="list">
            @for (m of macros; track m.clave) {
              <li [class]="'ns-dc__macro ns-dc__macro--' + m.clave">
                <div class="ns-dc__macro-fila">
                  <span class="ns-dc__macro-nombre">
                    <span class="ns-dc__punto" aria-hidden="true"></span>{{ m.nombre }}
                  </span>
                  <span class="ns-dc__macro-gramos ns-tnum">{{ n(m.gramos, 1) }} g</span>
                </div>
                <span class="ns-dc__barra" aria-hidden="true"><span [style.width.%]="m.porcentaje"></span></span>
                <span class="ns-dc__macro-pct ns-tnum">{{ m.porcentaje }} % de la energía</span>
              </li>
            }
          </ul>

          <p class="ns-dc__peso ns-tnum">
            <svg lucideIcon="scale" [size]="14" aria-hidden="true"></svg>
            {{ comida.alimentos.length === 1 ? '1 alimento' : comida.alimentos.length + ' alimentos' }}
            @if (gramos) {
              · {{ n(gramos) }} g en total
            }
          </p>
        </section>

        @if (comida.avisos.length) {
          <ns-alert type="warning" titulo="Avisos">
            <ul class="ns-dc__avisos">
              @for (aviso of comida.avisos; track aviso) {
                <li>{{ aviso }}</li>
              }
            </ul>
          </ns-alert>
        }

        <!-- Alimentos -->
        <section class="ns-dc__seccion" aria-labelledby="ns-dc-alimentos">
          <h3 class="ns-dc__subtitulo" id="ns-dc-alimentos">
            Alimentos <span class="ns-dc__contador ns-tnum">{{ comida.alimentos.length }}</span>
          </h3>
          <ul class="ns-dc__alimentos" role="list">
            @for (a of comida.alimentos; track a.id) {
              <li class="ns-dc__alimento">
                <span class="ns-dc__inicial" aria-hidden="true">{{ inicial(a.nombre) }}</span>
                <div class="ns-dc__alimento-cuerpo">
                  <div class="ns-dc__alimento-fila">
                    <span class="ns-dc__nombre">{{ a.nombre }}</span>
                    <span class="ns-dc__alimento-kcal ns-tnum">{{ n(a.kcal) }} kcal</span>
                  </div>
                  <span class="ns-dc__cantidad ns-tnum">{{ cantidad(a) }}</span>
                  <span class="ns-dc__chips ns-tnum">
                    <span class="ns-dc__mini ns-dc__mini--p"
                      ><abbr title="Proteína">P</abbr> {{ n(a.proteina, 1) }} g</span
                    >
                    <span class="ns-dc__mini ns-dc__mini--hc"
                      ><abbr title="Hidratos de carbono">HC</abbr> {{ n(a.carbohidratos, 1) }} g</span
                    >
                    <span class="ns-dc__mini ns-dc__mini--g"><abbr title="Grasa">G</abbr> {{ n(a.grasa, 1) }} g</span>
                  </span>
                  <span class="ns-dc__parte" aria-hidden="true"><span [style.width.%]="parte(a)"></span></span>
                  <span class="ns-sr-only">{{ parte(a) }} % de la energía de la comida</span>
                  @if (a.origenIa && a.confianzaIa !== null) {
                    <ns-badge class="ns-dc__confianza" [variant]="varianteConfianza(a.confianzaIa)" icon="sparkles">
                      Confianza {{ nivel(a.confianzaIa) }} · {{ porcentaje(a.confianzaIa) }}
                    </ns-badge>
                  }
                </div>
              </li>
            }
          </ul>
        </section>

        @if (comida.notas) {
          <section class="ns-dc__notas" aria-labelledby="ns-dc-notas">
            <span class="ns-dc__notas-icono" aria-hidden="true"><svg lucideIcon="notebook-pen" [size]="18"></svg></span>
            <div>
              <h3 class="ns-dc__notas-titulo" id="ns-dc-notas">Notas</h3>
              <p class="ns-dc__notas-texto">{{ comida.notas }}</p>
            </div>
          </section>
        }

        @if (esFoto) {
          <ns-disclaimer context="analisis" />
        }
      </div>

      <button nsPanelPie nsButton type="button" variant="secondary" icon="copy" (click)="cerrar('duplicar')">
        Duplicar
      </button>
      <button nsPanelPie nsButton type="button" icon="pencil" (click)="cerrar('editar')">Editar comida</button>
    </ns-panel-marca>
  `,
  styleUrl: './detalle-comida.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DetalleComidaComponent {
  private readonly ref = inject<DialogRef<ResultadoDetalleComida>>(DialogRef);
  protected readonly comida = inject<DetalleComidaData>(DIALOG_DATA).comida;

  protected readonly tipo = etiquetaTipo(this.comida);
  protected readonly icono = iconoTipo(this.comida);
  protected readonly origen = badgeOrigen(this.comida.origen);
  protected readonly esFoto = this.comida.origen === 'FOTO';
  /** "martes, 24 de noviembre". */
  protected readonly fecha = formatearFecha(this.comida.fecha, 'larga');
  protected readonly hora = horaCorta(this.comida);
  /** Subtítulo de la cabecera: "Martes, 24 de noviembre · 08:30". */
  protected readonly resumen = [this.fecha, this.hora].filter(Boolean).join(' · ');
  protected readonly gramos = this.comida.alimentos.reduce((s, a) => s + (a.gramos ?? 0), 0);

  private readonly reparto: RepartoMacros = repartoMacros(this.comida.totales);
  protected readonly macros = [
    { clave: 'p', nombre: 'Proteínas', gramos: this.comida.totales.proteina, porcentaje: this.reparto.proteina },
    {
      clave: 'hc',
      nombre: 'Hidratos',
      gramos: this.comida.totales.carbohidratos,
      porcentaje: this.reparto.carbohidratos,
    },
    { clave: 'g', nombre: 'Grasas', gramos: this.comida.totales.grasa, porcentaje: this.reparto.grasa },
  ];

  protected readonly radio = RADIO;
  /** Arcos del anillo (proteína, hidratos, grasa), con 2 px de hueco entre ellos. */
  protected readonly segmentos: SegmentoAnillo[] = (() => {
    const partes = [
      { clase: 'ns-dc__anillo-seg--p', pct: this.reparto.proteina },
      { clase: 'ns-dc__anillo-seg--hc', pct: this.reparto.carbohidratos },
      { clase: 'ns-dc__anillo-seg--g', pct: this.reparto.grasa },
    ].filter((p) => p.pct > 0);
    const hueco = partes.length > 1 ? 2 : 0;
    let acumulado = 0;
    return partes.map((p) => {
      const largo = Math.max(0, (p.pct / 100) * PERIMETRO - hueco);
      const segmento = { clase: p.clase, dash: `${largo} ${PERIMETRO - largo}`, offset: -acumulado };
      acumulado += (p.pct / 100) * PERIMETRO;
      return segmento;
    });
  })();

  protected readonly n = formatearNumero;

  /** "1 taza (240 g)", "150 g". Los gramos solo se añaden si la unidad no lo es ya. */
  protected cantidad(a: AlimentoRegistradoResponse): string {
    const base = `${CANTIDAD.format(a.cantidad)} ${a.unidad}`;
    const enGramos = /^(g|gramos?|ml|mililitros?)$/i.test(a.unidad.trim());
    return a.gramos !== null && !enGramos ? `${base} (${formatearNumero(a.gramos)} g)` : base;
  }

  protected inicial(nombre: string): string {
    return nombre.trim().charAt(0).toLocaleUpperCase('es') || '·';
  }

  /** Porcentaje de la energía de la comida que aporta el alimento. */
  protected parte(a: AlimentoRegistradoResponse): number {
    const total = this.comida.totales.kcal;
    return total > 0 ? Math.round((a.kcal / total) * 100) : 0;
  }

  protected nivel(confianza: number): NivelConfianza {
    return nivelConfianza(confianza);
  }

  protected varianteConfianza(confianza: number): NsBadgeVariant {
    return VARIANTES_CONFIANZA[nivelConfianza(confianza)];
  }

  protected porcentaje(confianza: number): string {
    return `${formatearNumero(confianza * 100)} %`;
  }

  protected cerrar(accion: 'editar' | 'duplicar'): void {
    this.ref.close({ accion, comida: this.comida });
  }
}
