import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import localeEs from '@angular/common/locales/es';
import {
  ApplicationConfig,
  LOCALE_ID,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser';
import { TitleStrategy, provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideLucideIcons } from '@lucide/angular';
import { provideEchartsCore } from 'ngx-echarts';

import { authInterceptor } from '@core/interceptors/auth.interceptor';
import { errorInterceptor } from '@core/interceptors/error.interceptor';
import { NutriSportTitleStrategy } from '@core/layout/titulo.strategy';
import { AuthService } from '@core/services/auth.service';
import { cargarEcharts } from '@shared/design/echarts-theme';
import { ICONOS_APP } from '@shared/design/iconos';
import { routes } from './app.routes';

// Datos de formato es-ES (coma decimal, punto de miles, nombres de días y meses).
registerLocaleData(localeEs, 'es-ES');

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Las páginas públicas llegan prerenderizadas (app.routes.server.ts): Angular reutiliza ese DOM.
    // Sin hidratación incremental ni repetición de eventos (activas por defecto): meten <script> en
    // línea en el HTML y la CSP de nginx (script-src 'self') los bloquearía.
    provideClientHydration(withNoIncrementalHydration()),
    // authInterceptor: token y refresh ante 401. errorInterceptor: HttpErrorResponse → ApiError.
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    // Título de la pestaña: "<title de la ruta> · NutriSport".
    { provide: TitleStrategy, useClass: NutriSportTitleStrategy },
    { provide: LOCALE_ID, useValue: 'es-ES' },
    // Iconos de Lucide disponibles por nombre en <svg lucideIcon="…"> (shared/design/iconos.ts).
    provideLucideIcons(...ICONOS_APP),
    // ECharts se carga bajo demanda (import dinámico) al pintar el primer ns-chart, y en ese momento
    // se registra el tema 'nutrisport' (shared/design/echarts-theme.ts).
    provideEchartsCore({ echarts: cargarEcharts }),
    // Recupera la sesión con la cookie ns_refresh antes de la primera navegación (NutriSport_API.md §2.1).
    provideAppInitializer(() => inject(AuthService).restaurarSesion()),
  ],
};
