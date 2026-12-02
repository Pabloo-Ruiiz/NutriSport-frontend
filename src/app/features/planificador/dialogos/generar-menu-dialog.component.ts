import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { catchError, forkJoin, map, of } from 'rxjs';

import type { MenuResponse, PerfilResponse, PreferenciaDto, TipoMenu } from '@core/models';
import {
  ETIQUETAS_ALERGENO,
  ETIQUETAS_DIETA,
  ETIQUETAS_INTOLERANCIA,
  ETIQUETAS_OBJETIVO,
  ETIQUETAS_TIPO_COMIDA,
} from '@core/models/etiquetas';
import { MenusService } from '@core/services/menus.service';
import { PerfilService } from '@core/services/perfil.service';
import { aApiError } from '@core/util/api-error';
import { hoyLocal } from '@core/util/fechas';
import { NsButtonComponent } from '@shared/ui/button/button.component';
import { NsAlertComponent } from '@shared/ui/feedback/alert.component';
import { NsCheckboxComponent } from '@shared/ui/form/checkbox.component';
import type { NsOpcion } from '@shared/ui/form/control-valor';
import { NsFormFieldComponent } from '@shared/ui/form/form-field.component';
import { NsInputDirective } from '@shared/ui/form/input.directive';
import { NsSegmentedComponent } from '@shared/ui/form/segmented.component';
import { formatearFecha, formatearNumero } from '@shared/pipes/formato';
import { NsSkeletonComponent } from '@shared/ui/feedback/skeleton.component';
import { NsPanelMarcaComponent } from '@shared/ui/overlay/panel-marca.component';
import { nombreDeporte } from '@core/util/deportes';
import { fechaInicioSugerida } from '../planificador';

export interface GenerarMenuData {
  /** Fecha de la semana que se está viendo: se propone si no es anterior a hoy. */
  fechaPreferida?: string | null;
}

/** Nombre del menú: máx. 100 caracteres (GenerarMenuRequest.nombre). */
export const MAX_NOMBRE_MENU = 100;

export const MENSAJE_SIN_RECETAS =
  'No hay recetas que encajen con tus restricciones: revisa tus preferencias o publica más recetas';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Generar un menú con el motor de reglas (docs/api/menus.md §7.5): tipo (Diario / Semanal), fecha
 * de inicio (no anterior a hoy; en semanal se propone el próximo lunes), nombre opcional y "Pedir
 * una explicación breve" → POST /menus/generar. Se cierra con el menú nuevo; sin valor si se cancela.
 *
 * - 422 SIN_RECETAS_COMPATIBLES → aviso para revisar preferencias o publicar recetas.
 * - 422 PERFIL_REQUERIDO → se cierra y lleva a /bienvenida.
 */
@Component({
  selector: 'app-generar-menu-dialog',
  imports: [
    FormsModule,
    LucideDynamicIcon,
    NsAlertComponent,
    NsButtonComponent,
    NsCheckboxComponent,
    NsFormFieldComponent,
    NsInputDirective,
    NsPanelMarcaComponent,
    NsSegmentedComponent,
    NsSkeletonComponent,
    RouterLink,
  ],
  templateUrl: './generar-menu-dialog.component.html',
  styleUrl: './generar-menu-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GenerarMenuDialogComponent {
  protected readonly ref = inject<DialogRef<MenuResponse>>(DialogRef);
  private readonly menusService = inject(MenusService);
  private readonly router = inject(Router);
  private readonly preferida = inject<GenerarMenuData | null>(DIALOG_DATA, { optional: true })?.fechaPreferida;

  private readonly perfilService = inject(PerfilService);

  /**
   * Lo que usa el motor para generar (perfil y preferencias): se enseña antes de generar, con un
   * enlace a Perfil para cambiarlo. undefined mientras carga; null si no se ha podido cargar.
   */
  protected readonly configuracion = toSignal(
    forkJoin({
      perfil: this.perfilService.obtener(),
      preferencias: this.perfilService.preferencias().pipe(catchError(() => of([] as PreferenciaDto[]))),
    }).pipe(
      map(({ perfil, preferencias }) => resumirConfiguracion(perfil, preferencias)),
      catchError(() => of(null)),
    ),
  );

  protected readonly hoy = hoyLocal();
  protected readonly maxNombre = MAX_NOMBRE_MENU;
  protected readonly tipos: NsOpcion<TipoMenu>[] = [
    { valor: 'DIARIO', etiqueta: 'Diario' },
    { valor: 'SEMANAL', etiqueta: 'Semanal' },
  ];

  protected readonly tipo = signal<TipoMenu>('SEMANAL');
  protected readonly fecha = signal(fechaInicioSugerida('SEMANAL', this.hoy, this.preferida));
  protected readonly nombre = signal('');
  protected readonly conExplicacion = signal(true);
  protected readonly generando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorFecha = signal<string | null>(null);

  /** "Del lunes 7 al domingo 13 de diciembre" o "Lunes, 7 de diciembre". */
  protected readonly periodo = computed(() => {
    const fecha = this.fecha();
    if (!FECHA.test(fecha)) return null;
    return this.tipo() === 'SEMANAL'
      ? `7 días desde el ${formatearFecha(fecha, 'larga')}`
      : formatearFecha(fecha, 'larga');
  });

  /** true cuando el usuario ha elegido la fecha: ya no se cambia al cambiar el tipo. */
  private fechaTocada = false;

  protected cambiarTipo(tipo: TipoMenu): void {
    this.tipo.set(tipo);
    if (!this.fechaTocada) this.fecha.set(fechaInicioSugerida(tipo, this.hoy, this.preferida));
  }

  protected cambiarFecha(fecha: string): void {
    this.fechaTocada = true;
    this.fecha.set(fecha);
    this.errorFecha.set(null);
  }

  protected generar(): void {
    if (this.generando()) return;
    const fechaInicio = this.fecha();
    if (!FECHA.test(fechaInicio)) {
      this.errorFecha.set('Indica la fecha de inicio.');
      return;
    }
    if (fechaInicio < this.hoy) {
      this.errorFecha.set('La fecha de inicio no puede ser anterior a hoy.');
      return;
    }

    const nombre = this.nombre().trim();
    this.generando.set(true);
    this.ref.disableClose = true;
    this.error.set(null);
    this.menusService
      .generar({
        tipo: this.tipo(),
        fechaInicio,
        conExplicacion: this.conExplicacion(),
        ...(nombre ? { nombre: nombre.slice(0, MAX_NOMBRE_MENU) } : {}),
      })
      .subscribe({
        next: (menu) => {
          this.ref.disableClose = false;
          this.ref.close(menu);
        },
        error: (e: unknown) => {
          const error = aApiError(e);
          this.generando.set(false);
          this.ref.disableClose = false;
          if (error.esCodigo('PERFIL_REQUERIDO')) {
            this.ref.close();
            void this.router.navigate(['/bienvenida']);
            return;
          }
          if (error.esCodigo('SIN_RECETAS_COMPATIBLES')) {
            this.error.set(MENSAJE_SIN_RECETAS);
            return;
          }
          const deFecha = error.errores.find((c) => c.campo === 'fechaInicio');
          if (deFecha) this.errorFecha.set(deFecha.mensaje);
          else this.error.set(error.detalle);
        },
      });
  }
}

export interface DatoConfiguracion {
  icono: string;
  etiqueta: string;
  valor: string;
}

const LISTA = new Intl.ListFormat('es', { style: 'long', type: 'conjunction' });

/** Lo que tiene en cuenta el motor, en frases cortas para el resumen previo. */
export function resumirConfiguracion(
  perfil: PerfilResponse,
  preferencias: readonly PreferenciaDto[],
): DatoConfiguracion[] {
  const n = formatearNumero;
  const dietas = preferencias
    .filter((p) => p.tipo === 'DIETA')
    .map((p) => (p.dieta ? ETIQUETAS_DIETA[p.dieta] : (p.detalle ?? 'Personalizada')));
  const restricciones = preferencias
    .filter((p) => p.tipo === 'ALERGIA' || p.tipo === 'INTOLERANCIA')
    .map((p) =>
      p.alergeno
        ? ETIQUETAS_ALERGENO[p.alergeno]
        : p.intolerancia
          ? `${ETIQUETAS_INTOLERANCIA[p.intolerancia]} (intolerancia)`
          : (p.detalle ?? ''),
    )
    .filter(Boolean);
  const franjas = perfil.tiposComida?.length ? perfil.tiposComida.map((t) => ETIQUETAS_TIPO_COMIDA[t]) : [];
  return [
    { icono: 'goal', etiqueta: 'Objetivo', valor: ETIQUETAS_OBJETIVO[perfil.objetivo] },
    {
      icono: 'flame',
      etiqueta: 'Energía diaria',
      valor: `${n(perfil.objetivoKcal)} kcal · P ${n(perfil.objetivoProteinaG)} g · HC ${n(perfil.objetivoCarbohidratosG)} g · G ${n(perfil.objetivoGrasaG)} g`,
    },
    {
      icono: 'dumbbell',
      etiqueta: 'Entrenamiento',
      valor: `${perfil.diasEntrenamientoSemana} ${perfil.diasEntrenamientoSemana === 1 ? 'día' : 'días'}/semana · ${nombreDeporte(perfil.deportePrincipal)}`,
    },
    {
      icono: 'utensils',
      etiqueta: 'Comidas al día',
      valor: franjas.length ? `${franjas.length}: ${LISTA.format(franjas)}` : `${perfil.comidasPorDia}`,
    },
    { icono: 'leaf', etiqueta: 'Dieta', valor: dietas.length ? LISTA.format(dietas) : 'Sin dieta específica' },
    {
      icono: 'shield-check',
      etiqueta: 'Alergias e intolerancias',
      valor: restricciones.length ? LISTA.format(restricciones) : 'Ninguna',
    },
  ];
}
