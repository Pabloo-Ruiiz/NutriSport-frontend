import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';

import type { MenuResponse, TipoComida } from '@core/models';
import { formatearNumero } from '@shared/pipes/formato';
import { NumeroPipe } from '@shared/pipes/numero.pipe';
import { NsDisclaimerComponent } from '@shared/ui/feedback/disclaimer.component';
import { analizarMenu, diaSemanaCorto, separarExplicacion } from '../planificador';

/**
 * Resumen del menú (DESIGN.md §7.10): media de kcal, % de ajuste al objetivo, proteína media y días
 * de entreno, tal como los da el servidor (`resumen` y `diaEntreno`). Debajo, la explicación del menú
 * en una tarjeta plegable con el aviso orientativo.
 *
 * El menú lo genera un algoritmo de reglas, así que no lleva tratamiento IA; solo la explicación,
 * que la redacta la IA, va en una tarjeta `ai`. Sin explicación, el aviso se muestra solo.
 */
@Component({
  selector: 'app-resumen-semana',
  imports: [LucideDynamicIcon, NsDisclaimerComponent, NumeroPipe],
  template: `
    <dl class="ns-rs__cifras">
      <div class="ns-rs__cifra ns-rs__cifra--kcal">
        <dt><svg lucideIcon="flame" [size]="16" aria-hidden="true"></svg>Media planificada</dt>
        <dd>
          <strong>{{ menu().resumen.mediaKcal | numero }}</strong> kcal/día
        </dd>
      </div>
      <div class="ns-rs__cifra" [class.ns-rs__cifra--fuera]="fueraDeRango()">
        <dt><svg lucideIcon="goal" [size]="16" aria-hidden="true"></svg>Ajuste al objetivo</dt>
        <dd>
          <strong>{{ menu().resumen.ajustePorcentaje | numero }} %</strong> rango ±10 %
        </dd>
      </div>
      <div class="ns-rs__cifra ns-rs__cifra--proteina">
        <dt><svg lucideIcon="dumbbell" [size]="16" aria-hidden="true"></svg>Proteína media</dt>
        <dd>
          <strong class="ns-rs__proteina">{{ menu().resumen.proteinaMedia | numero }}</strong> g/día
        </dd>
      </div>
      <div class="ns-rs__cifra ns-rs__cifra--entreno">
        <dt><svg lucideIcon="activity" [size]="16" aria-hidden="true"></svg>Días de entreno</dt>
        <dd>
          <strong>{{ diasEntreno() }}</strong> {{ diasEntreno() === 1 ? 'día' : 'días' }}
        </dd>
      </div>
    </dl>

    <section class="ns-rs__porque" aria-labelledby="ns-rs-porque-titulo">
      <h3 class="ns-rs__porque-titulo" id="ns-rs-porque-titulo">
        <button
          type="button"
          class="ns-rs__plegar"
          [attr.aria-expanded]="abierta()"
          aria-controls="ns-rs-explicacion"
          (click)="abierta.set(!abierta())"
        >
          <span class="ns-rs__porque-icono" aria-hidden="true"><svg lucideIcon="sparkles" [size]="16"></svg></span>
          <span class="ns-rs__porque-textos">
            Por qué este menú
            <span class="ns-rs__porque-resumen">{{ resumenPorque() }}</span>
          </span>
          <svg
            class="ns-rs__chevron"
            [class.ns-rs__chevron--abierta]="abierta()"
            lucideIcon="chevron-down"
            [size]="18"
            aria-hidden="true"
          ></svg>
        </button>
      </h3>
      <div id="ns-rs-explicacion" class="ns-rs__explicacion" [hidden]="!abierta()">
        @if (explicacion().texto; as texto) {
          <p class="ns-rs__texto">{{ texto }}</p>
        }
        <ul class="ns-rs__bloques" role="list">
          @for (b of analisis().bloques; track b.clave) {
            <li class="ns-rs__bloque" [class]="'ns-rs__bloque ns-rs__bloque--' + b.tono">
              <span class="ns-rs__bloque-icono" aria-hidden="true"><svg [lucideIcon]="b.icono" [size]="16"></svg></span>
              <span class="ns-rs__bloque-textos">
                <span class="ns-rs__bloque-cabecera">
                  <strong>{{ b.titulo }}</strong>
                  <span class="ns-rs__bloque-dato ns-tnum">{{ b.dato }}</span>
                </span>
                <span>{{ b.texto }}</span>
                @if (b.valor !== undefined) {
                  <span class="ns-rs__bloque-barra" aria-hidden="true"><span [style.width.%]="b.valor"></span></span>
                }
              </span>
            </li>
          }
        </ul>

        @if (analisis().desviaciones.length || explicacion().avisos.length) {
          <div class="ns-rs__detalles">
            @if (analisis().desviaciones.length) {
              <div class="ns-rs__desviaciones">
                <p class="ns-rs__subtitulo">
                  <svg lucideIcon="triangle-exclamation-point" [size]="14" aria-hidden="true"></svg>
                  Días fuera del ±10 %
                </p>
                <ul role="list">
                  @for (d of analisis().desviaciones; track d.fecha) {
                    <li>
                      <span class="ns-rs__dia">{{ diaCorto(d.fecha) }}</span>
                      <span class="ns-rs__cifra-dia ns-tnum">
                        {{ n(d.planificado) }} / {{ n(d.objetivo) }} kcal
                        <span [class.ns-rs__exceso]="d.pct > 110"
                          >({{ d.pct > 100 ? '+' : '' }}{{ d.pct - 100 }} %)</span
                        >
                      </span>
                      <span class="ns-rs__causa">{{ d.causa }}</span>
                    </li>
                  }
                </ul>
              </div>
            }

            @if (explicacion().avisos.length) {
              <div class="ns-rs__avisos">
                <p class="ns-rs__subtitulo">
                  <svg lucideIcon="info" [size]="14" aria-hidden="true"></svg>
                  Avisos del menú
                </p>
                <ul role="list">
                  @for (a of explicacion().avisos; track a) {
                    <li>{{ a }}</li>
                  }
                </ul>
              </div>
            }
          </div>
        }
        <ns-disclaimer context="menu" />
      </div>
    </section>
  `,
  styleUrl: './resumen-semana.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResumenSemanaComponent {
  readonly menu = input.required<MenuResponse>();
  /** Franjas del perfil (para saber si falta alguna); null = las de siempre. */
  readonly fijas = input<readonly TipoComida[] | null>(null);

  protected readonly n = formatearNumero;
  protected readonly explicacion = computed(() => separarExplicacion(this.menu().explicacion));
  protected readonly analisis = computed(() => analizarMenu(this.menu(), this.fijas() ?? undefined));
  /** Una línea con lo esencial, visible con el bloque plegado. */
  protected readonly resumenPorque = computed(() => {
    const { bloques, desviaciones } = this.analisis();
    const avisos = bloques.filter((b) => b.tono === 'aviso').length + this.explicacion().avisos.length;
    if (!avisos && !desviaciones.length) return 'Todo dentro de tus objetivos';
    const dias = desviaciones.length;
    return dias ? `${dias} ${dias === 1 ? 'día' : 'días'} fuera del ±10 %` : 'Con algún aviso';
  });

  protected diaCorto(fecha: string): string {
    return `${diaSemanaCorto(fecha)} ${Number(fecha.slice(8, 10))}`;
  }

  protected readonly abierta = signal(false);
  /** Fuera del rango ±10 % del objetivo. */
  protected readonly fueraDeRango = computed(() => {
    const ajuste = this.menu().resumen.ajustePorcentaje;
    return ajuste < 90 || ajuste > 110;
  });
  protected readonly diasEntreno = computed(() => this.menu().dias.filter((d) => d.diaEntreno).length);
}
