import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';

import type { ObjetivosResponse, PesoResponse } from '@core/models';
import { PerfilService } from '@core/services/perfil.service';
import { aApiError } from '@core/util/api-error';
import { formatearNumero } from '@shared/pipes/formato';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import type { NsColorDato } from '@shared/ui/data/colores';
import { NsProgressBarComponent } from '@shared/ui/data/progress-bar.component';
import { NsRingComponent } from '@shared/ui/data/ring.component';
import { NsBadgeComponent } from '@shared/ui/feedback/badge.component';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import { NsDialogService } from '@shared/ui/overlay/dialog.service';
import { ObjetivosManualesDialogComponent } from './componentes/objetivos-manuales-dialog.component';
import { type DatosRegistrarPeso, RegistrarPesoDialogComponent } from './componentes/registrar-peso-dialog.component';
import { VolverCalculoDialogComponent } from './componentes/volver-calculo-dialog.component';

/** kcal por gramo de cada macro (Atwater). */
const KCAL_G = { proteinaG: 4, carbohidratosG: 4, grasaG: 9 } as const;

const MACROS: { clave: keyof typeof KCAL_G; nombre: string; color: NsColorDato }[] = [
  { clave: 'proteinaG', nombre: 'Proteína', color: 'protein' },
  { clave: 'carbohidratosG', nombre: 'Hidratos', color: 'carbs' },
  { clave: 'grasaG', nombre: 'Grasa', color: 'fat' },
];

type Modo = 'automatico' | 'manual';

/**
 * Tus objetivos diarios en Mi perfil (DESIGN.md «Mi perfil»): lateral en escritorio y debajo del
 * formulario en móvil. Energía en un anillo; los tres macros en tarjetas iguales con gramos, % de
 * la energía y barra; el modo de cálculo como dos tarjetas (Automático · Manual) y el peso actual
 * con «Registrar peso».
 *
 * - Manual (desde Automático): diálogo de objetivos manuales. «Ajustar cifras» lo reabre.
 * - Automático (desde Manual): diálogo «¿Volver al cálculo automático?» y DELETE.
 * Emite los objetivos nuevos y el pesaje registrado; quien la usa decide qué recargar.
 */
@Component({
  selector: 'app-tarjeta-objetivos',
  imports: [LucideDynamicIcon, NsBadgeComponent, NsButtonComponent, NsProgressBarComponent, NsRingComponent],
  template: `
    <section class="ns-to" aria-labelledby="ns-to-titulo">
      <header class="ns-to__cabecera">
        <span class="ns-to__icono" aria-hidden="true"><svg lucideIcon="goal" [size]="20"></svg></span>
        <div class="ns-to__titulos">
          <h2 class="ns-to__titulo" id="ns-to-titulo">Tus objetivos diarios</h2>
          <p class="ns-to__subtitulo">
            {{ objetivos().manuales ? 'Fijados por ti' : 'Calculados con tu perfil' }}
          </p>
        </div>
        @if (objetivos().manuales) {
          <ns-badge icon="pencil">Manuales</ns-badge>
        }
      </header>

      <!-- Energía -->
      <div class="ns-to__energia">
        <ns-ring
          [value]="objetivos().kcal"
          [max]="objetivos().kcal"
          [size]="124"
          color="kcal"
          unidad="kcal"
          etiqueta="Energía diaria"
        >
          <span class="ns-to__kcal ns-tnum">{{ n(objetivos().kcal) }}</span>
          <span class="ns-to__kcal-unidad">kcal / día</span>
        </ns-ring>
      </div>

      <!-- Macros: tres tarjetas iguales -->
      <ul class="ns-to__macros" role="list">
        @for (m of macros; track m.clave) {
          <li class="ns-to__macro" [attr.data-color]="m.color">
            <span class="ns-to__macro-nombre">{{ m.nombre }}</span>
            <span class="ns-to__macro-valor ns-tnum">{{ n(objetivos()[m.clave]) }}<small>g</small></span>
            <ns-progress-bar
              [value]="porcentaje(m.clave)"
              [max]="100"
              [color]="m.color"
              [alto]="5"
              unidad="%"
              [etiqueta]="m.nombre + ': parte de la energía'"
            />
            <span class="ns-to__macro-pct ns-tnum">{{ porcentaje(m.clave) }} % energía</span>
          </li>
        }
      </ul>

      <!-- Modo de cálculo -->
      <div class="ns-to__modo">
        <p class="ns-to__etiqueta" id="ns-to-modo">Modo de cálculo</p>
        <div class="ns-to__opciones" role="radiogroup" aria-labelledby="ns-to-modo">
          @for (o of opciones; track o.valor) {
            <button
              type="button"
              role="radio"
              class="ns-to__opcion"
              [class.ns-to__opcion--activa]="modo() === o.valor"
              [attr.aria-checked]="modo() === o.valor"
              [disabled]="ocupado()"
              (click)="elegirModo(o.valor)"
            >
              <svg class="ns-to__opcion-icono" [lucideIcon]="o.icono" [size]="18" aria-hidden="true"></svg>
              <span class="ns-to__opcion-titulo">{{ o.titulo }}</span>
              <span class="ns-to__opcion-texto">{{ o.texto }}</span>
            </button>
          }
        </div>
        <p class="ns-to__ayuda">
          @if (objetivos().manuales) {
            No se recalculan cuando cambias tu perfil o tu peso.
          } @else {
            Se recalculan solos cuando cambias tu perfil o registras tu peso.
          }
        </p>
        @if (objetivos().manuales) {
          <button nsButton type="button" variant="secondary" icon="pencil" fullWidth (click)="fijarManuales()">
            Ajustar cifras
          </button>
        }
      </div>

      <!-- Peso -->
      <div class="ns-to__peso">
        <span class="ns-to__peso-icono" aria-hidden="true"><svg lucideIcon="scale" [size]="18"></svg></span>
        <span class="ns-to__peso-textos">
          <span class="ns-to__etiqueta">Peso actual</span>
          <strong class="ns-tnum">{{ pesoKg() !== null ? n(pesoKg()!, 1) + ' kg' : '—' }}</strong>
        </span>
        <button nsButton type="button" icon="plus" (click)="registrarPeso()">Registrar peso</button>
      </div>
    </section>
  `,
  styles: `
    @use 'abstracts/breakpoints' as bp;

    .ns-to {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-4);
      padding: var(--ns-space-5);
      border: 1px solid var(--ns-brand-border);
      border-radius: var(--ns-radius-xl);
      background:
        radial-gradient(120% 60% at 50% 0%, rgba(50, 213, 131, 0.1), rgba(50, 213, 131, 0) 70%),
        var(--ns-surface-tinted);
    }
    p,
    h2 {
      margin: 0;
    }
    .ns-to__cabecera {
      display: flex;
      align-items: center;
      gap: var(--ns-space-3);
    }
    .ns-to__icono {
      display: grid;
      flex-shrink: 0;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: var(--ns-radius-lg);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
    .ns-to__titulos {
      flex: 1;
      min-width: 0;
    }
    .ns-to__titulo {
      color: var(--ns-text);
      font: 800 1rem/1.375rem var(--ns-font-display);
    }
    .ns-to__subtitulo {
      color: var(--ns-text-tertiary);
      font: 500 0.75rem/1rem var(--ns-font-body);
    }

    /* Energía */
    .ns-to__energia {
      display: flex;
      justify-content: center;
      padding: var(--ns-space-2) 0;
    }
    .ns-to__kcal {
      color: var(--ns-text);
      font: 800 1.5rem/1.1 var(--ns-font-display);
    }
    .ns-to__kcal-unidad {
      color: var(--ns-text-tertiary);
      font: 600 0.75rem/1rem var(--ns-font-body);
    }

    /* Macros */
    .ns-to__macros {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--ns-space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .ns-to__macro {
      --ns-to-color: var(--ns-data-protein);
      --ns-to-fondo: var(--ns-data-protein-bg);
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
      padding: var(--ns-space-3) 10px;
      border: 1px solid var(--ns-border-tinted);
      border-top: 2px solid var(--ns-to-color);
      border-radius: var(--ns-radius-md);
      background: linear-gradient(180deg, var(--ns-to-fondo), transparent 75%);
    }
    .ns-to__macro[data-color='carbs'] {
      --ns-to-color: var(--ns-data-carbs);
      --ns-to-fondo: var(--ns-data-carbs-bg);
    }
    .ns-to__macro[data-color='fat'] {
      --ns-to-color: var(--ns-data-fat);
      --ns-to-fondo: var(--ns-data-fat-bg);
    }
    .ns-to__macro-nombre {
      color: var(--ns-to-color);
      font: 700 0.75rem/1rem var(--ns-font-body);
    }
    .ns-to__macro-valor {
      color: var(--ns-text);
      font: 800 1.25rem/1.5rem var(--ns-font-display);
      white-space: nowrap;
      small {
        margin-left: 2px;
        color: var(--ns-text-tertiary);
        font: 500 0.75rem/1rem var(--ns-font-body);
      }
    }
    .ns-to__macro-pct {
      color: var(--ns-text-tertiary);
      font: 500 0.75rem/1rem var(--ns-font-body);
      white-space: nowrap;
    }

    /* Modo */
    .ns-to__modo {
      display: flex;
      flex-direction: column;
      gap: var(--ns-space-2);
      padding-top: var(--ns-space-4);
      border-top: 1px solid var(--ns-border-tinted);
    }
    .ns-to__etiqueta {
      color: var(--ns-text-tertiary);
      font: 700 0.6875rem/1rem var(--ns-font-body);
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .ns-to__opciones {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--ns-space-2);
    }
    .ns-to__opcion {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      align-items: center;
      column-gap: var(--ns-space-2);
      row-gap: 2px;
      padding: var(--ns-space-3);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      background: rgba(9, 34, 23, 0.55);
      color: var(--ns-text);
      text-align: left;
      cursor: pointer;
      transition:
        border-color var(--ns-duration-fast) var(--ns-ease-out),
        background-color var(--ns-duration-fast) var(--ns-ease-out);
      &:hover:not(:disabled):not(.ns-to__opcion--activa) {
        border-color: var(--ns-brand-border);
      }
      &:focus-visible {
        outline: 2px solid var(--ns-focus-ring);
        outline-offset: 2px;
      }
      &:disabled {
        opacity: 0.6;
        cursor: progress;
      }
    }
    .ns-to__opcion-icono {
      color: var(--ns-text-tertiary);
    }
    .ns-to__opcion-titulo {
      font: 700 0.875rem/1.25rem var(--ns-font-body);
    }
    .ns-to__opcion-texto {
      grid-column: 1 / -1;
      color: var(--ns-text-tertiary);
      font: 500 0.75rem/1rem var(--ns-font-body);
    }
    // Elegida: borde verde de 2 px, fondo verde e icono verde (no solo color).
    .ns-to__opcion--activa {
      border-color: var(--ns-brand);
      background: var(--ns-brand-bg);
      box-shadow: inset 0 0 0 1px var(--ns-brand);
      .ns-to__opcion-icono,
      .ns-to__opcion-titulo {
        color: var(--ns-brand);
      }
    }
    .ns-to__ayuda {
      color: var(--ns-text-secondary);
      font: 400 0.8125rem/1.125rem var(--ns-font-body);
    }

    /* Peso */
    .ns-to__peso {
      display: flex;
      align-items: center;
      gap: var(--ns-space-3);
      padding: var(--ns-space-3);
      border: 1px solid var(--ns-border-tinted);
      border-radius: var(--ns-radius-lg);
      background: rgba(9, 34, 23, 0.55);
    }
    .ns-to__peso-icono {
      display: grid;
      flex-shrink: 0;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: var(--ns-radius-md);
      background: var(--ns-brand-bg);
      color: var(--ns-brand);
    }
    .ns-to__peso-textos {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
      strong {
        color: var(--ns-text);
        font: 800 1.125rem/1.5rem var(--ns-font-display);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TarjetaObjetivosComponent {
  readonly objetivos = input.required<ObjetivosResponse>();
  /** Peso actual del perfil, para empezar el diálogo de pesaje desde él. */
  readonly pesoKg = input<number | null>(null);

  readonly objetivosCambiados = output<ObjetivosResponse>();
  readonly pesoRegistrado = output<PesoResponse>();

  private readonly perfil = inject(PerfilService);
  private readonly dialogos = inject(NsDialogService);
  private readonly toasts = inject(NsToastService);

  protected readonly macros = MACROS;
  protected readonly opciones: { valor: Modo; titulo: string; texto: string; icono: string }[] = [
    { valor: 'automatico', titulo: 'Automático', texto: 'Se ajustan a tu perfil', icono: 'refresh-cw' },
    { valor: 'manual', titulo: 'Manual', texto: 'Tú fijas las cifras', icono: 'pencil' },
  ];
  /** Modo visible: sigue a `manuales` salvo mientras hay un diálogo abierto. */
  protected readonly modo = linkedSignal<Modo>(() => (this.objetivos().manuales ? 'manual' : 'automatico'));
  protected readonly ocupado = signal(false);
  protected readonly n = formatearNumero;

  /** % de la energía que aporta cada macro. */
  private readonly reparto = computed(() => {
    const o = this.objetivos();
    const total = o.proteinaG * KCAL_G.proteinaG + o.carbohidratosG * KCAL_G.carbohidratosG + o.grasaG * KCAL_G.grasaG;
    const pct = (clave: keyof typeof KCAL_G) =>
      total > 0 ? Math.round(((o[clave] * KCAL_G[clave]) / total) * 100) : 0;
    return { proteinaG: pct('proteinaG'), carbohidratosG: pct('carbohidratosG'), grasaG: pct('grasaG') };
  });

  protected porcentaje(clave: keyof typeof KCAL_G): number {
    return this.reparto()[clave];
  }

  protected elegirModo(modo: Modo): void {
    if (modo === this.modo()) return;
    this.modo.set(modo);
    if (modo === 'manual') this.fijarManuales();
    else void this.volverAlCalculo();
  }

  protected fijarManuales(): void {
    const ref = this.dialogos.open<ObjetivosManualesDialogComponent, ObjetivosResponse, ObjetivosResponse>(
      ObjetivosManualesDialogComponent,
      { titulo: 'Fijar objetivos manualmente', size: 'md', data: this.objetivos() },
    );
    ref.closed.subscribe((respuesta) => {
      if (respuesta) {
        this.objetivosCambiados.emit(respuesta);
        this.toasts.exito('Objetivos fijados', 'Ya no se recalcularán al cambiar tu perfil.');
      }
      // Cancelado: el modo vuelve a su estado real.
      this.modo.set((respuesta?.manuales ?? this.objetivos().manuales) ? 'manual' : 'automatico');
    });
  }

  protected async volverAlCalculo(): Promise<void> {
    const ref = this.dialogos.open<VolverCalculoDialogComponent, boolean, ObjetivosResponse>(
      VolverCalculoDialogComponent,
      { titulo: '¿Volver al cálculo automático?', size: 'md', data: this.objetivos() },
    );
    const confirmado = await firstValueFrom(ref.closed);
    if (!confirmado) {
      this.modo.set(this.objetivos().manuales ? 'manual' : 'automatico');
      return;
    }
    this.ocupado.set(true);
    try {
      const respuesta = await firstValueFrom(this.perfil.volverAlCalculo());
      this.objetivosCambiados.emit(respuesta);
      this.toasts.exito('Objetivos recalculados', 'Vuelven a ajustarse a tu perfil.');
    } catch (e) {
      this.modo.set(this.objetivos().manuales ? 'manual' : 'automatico');
      this.toasts.error('No hemos podido volver al cálculo automático', aApiError(e).detalle);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected registrarPeso(): void {
    const ref = this.dialogos.open<RegistrarPesoDialogComponent, PesoResponse, DatosRegistrarPeso>(
      RegistrarPesoDialogComponent,
      { titulo: 'Registrar peso', size: 'sm', data: { pesoKg: this.pesoKg() } },
    );
    ref.closed.subscribe((pesaje) => {
      if (pesaje) this.pesoRegistrado.emit(pesaje);
    });
  }
}
