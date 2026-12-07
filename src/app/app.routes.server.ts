import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Qué se prerenderiza en el build (outputMode "static", sin servidor Node en producción).
 *
 * - Las páginas públicas sin datos del usuario se generan como HTML en el build: el navegador pinta
 *   el login o la política sin esperar al JavaScript y después Angular hidrata esa misma página.
 * - Todo lo demás necesita sesión o parámetros de la URL (verificar-email?token=…): se sirve
 *   index.csr.html y se pinta en el navegador, como antes.
 */
export const serverRoutes: ServerRoute[] = [
  { path: 'login', renderMode: RenderMode.Prerender },
  { path: 'registro', renderMode: RenderMode.Prerender },
  { path: 'recuperar-password', renderMode: RenderMode.Prerender },
  { path: 'politica-de-privacidad', renderMode: RenderMode.Prerender },
  { path: '**', renderMode: RenderMode.Client },
];
