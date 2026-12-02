import { InteractivityChecker } from '@angular/cdk/a11y';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { ApplicationRef, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideLucideIcons } from '@lucide/angular';

import { LayoutService } from '@core/layout/layout.service';
import type { ComidasDiaResponse, RegistroComidaResponse } from '@core/models';
import { hoyLocal, sumarDias } from '@core/util/fechas';
import { environment } from '@env/environment';
import { ICONOS_APP } from '@shared/design/iconos';
import { NsToastService } from '@shared/ui/feedback/toast.service';
import { peticionDesdeRespuesta } from '../componentes/comida-util';
import { errorRango } from './filtros-historial.component';
import { HistorialComidasComponent } from './historial-comidas.component';
import { HistorialComidasStore } from './historial-comidas.store';

class InteractivityCheckerJsdom {
  isDisabled = (e: HTMLElement) => e.hasAttribute('disabled');
  isVisible = () => true;
  isFocusable = (e: HTMLElement) => e.matches('button, input, select, textarea, a[href], [tabindex]');
  isTabbable = (e: HTMLElement) => this.isFocusable(e) && e.tabIndex >= 0;
}

const URL = `${environment.apiUrl}/comidas`;
const HOY = hoyLocal();
const AYER = sumarDias(HOY, -1);

function comida(id: string, fecha: string, cambios: Partial<RegistroComidaResponse> = {}): RegistroComidaResponse {
  return {
    id,
    fecha,
    hora: '08:30:00',
    tipoComida: 'DESAYUNO',
    origen: 'MANUAL',
    notas: 'Antes de entrenar',
    alimentos: [
      {
        id: `${id}-a`,
        alimentoId: 'avena',
        nombre: 'Avena',
        cantidad: 60,
        unidad: 'g',
        gramos: 60,
        kcal: 230,
        proteina: 8,
        carbohidratos: 40,
        grasa: 4,
        origenIa: false,
        confianzaIa: null,
      },
    ],
    totales: { kcal: 400, proteina: 8, carbohidratos: 40, grasa: 4 },
    avisos: [],
    ...cambios,
  };
}

function dia(fecha: string, comidas: RegistroComidaResponse[]): ComidasDiaResponse {
  return {
    fecha,
    comidas,
    totales: { kcal: comidas.reduce((s, c) => s + c.totales.kcal, 0), proteina: 0, carbohidratos: 0, grasa: 0 },
  };
}

const esMovil = signal(false);
let http: HttpTestingController;

function historial(): TestRequest[] {
  return http.match((r) => r.method === 'GET' && r.url === URL);
}

/** GET /alimentos/recientes: se pide cuando lo cargado no tiene comidas (¿vacío inicial?). */
function recientes(): TestRequest[] {
  return http.match((r) => r.method === 'GET' && r.url === `${environment.apiUrl}/alimentos/recientes`);
}

const UN_RECIENTE = [
  {
    id: 'avena',
    nombre: 'Avena',
    marca: null,
    kcal100: 380,
    proteinas100: 13,
    carbohidratos100: 60,
    grasas100: 7,
    fuente: 'ADMIN',
  },
];

async function crear(dias: ComidasDiaResponse[] = []): Promise<ComponentFixture<HistorialComidasComponent>> {
  const fixture = TestBed.createComponent(HistorialComidasComponent);
  fixture.detectChanges();
  const [req] = historial();
  expect(req.request.params.get('desde')).toBe(sumarDias(HOY, -29));
  expect(req.request.params.get('hasta')).toBe(HOY);
  expect(req.request.params.has('tipo')).toBe(false);
  req.flush(dias);
  await fixture.whenStable();
  return fixture;
}

function texto(fixture: ComponentFixture<unknown>): string {
  return (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');
}

beforeEach(() => {
  esMovil.set(false);
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideRouter([]),
      provideLucideIcons(...ICONOS_APP),
      { provide: LayoutService, useValue: { esMovil } },
      { provide: InteractivityChecker, useClass: InteractivityCheckerJsdom },
    ],
  });
  http = TestBed.inject(HttpTestingController);
});

afterEach(() => document.querySelector('.cdk-overlay-container')?.replaceChildren());

describe('HistorialComidasComponent', () => {
  it('carga los últimos 30 días, agrupa por día (el más reciente primero) y resume el periodo', async () => {
    const fixture = await crear([
      dia(AYER, [comida('c1', AYER)]),
      dia(HOY, [
        comida('c2', HOY),
        comida('c3', HOY, {
          hora: '14:00:00',
          tipoComida: 'COMIDA',
          totales: { kcal: 800, proteina: 0, carbohidratos: 0, grasa: 0 },
        }),
      ]),
    ]);
    const fechas = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.ns-historial__fecha')].map((h) =>
      h.textContent!.trim(),
    );
    expect(fechas[0]).toMatch(/^Hoy · /);
    expect(fechas[1]).toMatch(/^Ayer · /);
    expect(texto(fixture)).toContain('1.200 kcal');
    // (1.200 + 400) / 2 días
    expect(texto(fixture)).toMatch(/800 ?kcal por día con comidas/);
    expect(fixture.nativeElement.querySelectorAll('app-meal-card').length).toBe(3);
  });

  it('sin ninguna comida nunca (recientes vacío): estado vacío inicial con "Registrar mi primera comida"', async () => {
    const fixture = await crear([]);
    recientes()[0].flush([]);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('Empieza a registrar tus comidas');
    const cta = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('a[href="/comidas/nueva"]')!;
    expect(cta.textContent).toContain('Registrar mi primera comida');
    // Sin nada que filtrar ni paginar.
    expect(texto(fixture)).not.toContain('Filtros');
    expect(texto(fixture)).not.toContain('Cargar 30 días más');
  });

  it('con comidas en otras fechas: "No hay comidas en las fechas seleccionadas" y "Cambiar fechas"', async () => {
    const fixture = await crear([]);
    recientes()[0].flush(UN_RECIENTE);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('No hay comidas en las fechas seleccionadas');
    expect(texto(fixture)).toContain('Cambiar fechas');
    expect(texto(fixture)).not.toContain('Limpiar filtros');
  });

  it('distingue el error del servidor del de conexión; ambos con "Volver a intentar"', async () => {
    const fixture = await crear([dia(HOY, [comida('c1', HOY)])]);
    const store = fixture.debugElement.injector.get(HistorialComidasStore);

    store.cargar();
    historial()[0].flush({ title: 'Error', detail: 'Servidor caído' }, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(texto(fixture)).toContain('No hemos podido cargar tus comidas');
    expect(texto(fixture)).toContain('Volver a intentar');

    store.cargar();
    historial()[0].error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
    await fixture.whenStable();
    expect(store.tipoError()).toBe('conexion');
    expect(texto(fixture)).toContain('No hay conexión con NutriSport');

    [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')]
      .find((b) => b.textContent!.includes('Volver a intentar'))!
      .click();
    historial()[0].flush([dia(HOY, [comida('c1', HOY)])]);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('app-meal-card').length).toBe(1);
  });

  it('el tipo se pide al servidor; el origen se filtra en el cliente', async () => {
    const fixture = await crear([dia(HOY, [comida('c1', HOY), comida('c2', HOY, { origen: 'FOTO' })])]);
    const store = fixture.debugElement.injector.get(HistorialComidasStore);

    store.aplicarFiltros({ ...store.filtros(), origenes: ['FOTO'] });
    expect(historial().length).toBe(0);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('app-meal-card').length).toBe(1);

    store.aplicarFiltros({ ...store.filtros(), tipo: 'CENA' });
    const [req] = historial();
    expect(req.request.params.get('tipo')).toBe('CENA');
    req.flush([]);
    recientes()[0].flush(UN_RECIENTE);
    await fixture.whenStable();
    expect(texto(fixture)).toContain('No hay comidas en las fechas seleccionadas');

    // "Limpiar filtros" vuelve a los de por defecto (vuelve a pedir sin tipo).
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')]
      .find((b) => b.textContent!.trim() === 'Limpiar filtros')!
      .click();
    const [otra] = historial();
    expect(otra.request.params.has('tipo')).toBe(false);
    expect(store.filtros().origenes).toEqual([]);
  });

  it('los filtros aplicados se ven como chips; cada uno se quita por separado', async () => {
    const fixture = await crear([dia(HOY, [comida('c1', HOY), comida('c2', HOY, { origen: 'FOTO' })])]);
    const store = fixture.debugElement.injector.get(HistorialComidasStore);
    store.aplicarFiltros({ ...store.filtros(), origenes: ['FOTO', 'PLAN'] });
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    const chips = [...host.querySelectorAll<HTMLButtonElement>('.ns-hist__chip')];
    expect(chips.map((c) => c.textContent!.trim())).toEqual(['Foto', 'Plan']);
    expect(host.querySelector('.ns-hist__filtros')!.getAttribute('aria-label')).toBe('Filtros, 2 aplicados');

    chips[1].click();
    await fixture.whenStable();
    expect(store.filtros().origenes).toEqual(['FOTO']);
    expect(historial().length).toBe(0); // el origen se filtra en el cliente
  });

  it('"Cargar 30 días más" pide los 30 días anteriores y los añade', async () => {
    const fixture = await crear([dia(HOY, [comida('c1', HOY)])]);
    const boton = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((b) =>
      b.textContent!.includes('Cargar 30 días más'),
    )!;
    boton.click();
    const [req] = historial();
    expect(req.request.params.get('desde')).toBe(sumarDias(HOY, -59));
    expect(req.request.params.get('hasta')).toBe(sumarDias(HOY, -30));
    const antiguo = sumarDias(HOY, -40);
    req.flush([dia(antiguo, [comida('c0', antiguo)])]);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('app-meal-card').length).toBe(2);
  });

  it('eliminar quita la tarjeta al momento; "Deshacer" la vuelve a registrar con POST /comidas', async () => {
    const original = comida('c1', HOY);
    const fixture = await crear([dia(HOY, [original])]);
    const store = fixture.debugElement.injector.get(HistorialComidasStore);
    const componente = fixture.componentInstance as unknown as { eliminar(c: RegistroComidaResponse): void };

    componente.eliminar(original);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('app-meal-card').length).toBe(0);
    const borrar = http.expectOne(`${URL}/c1`);
    expect(borrar.request.method).toBe('DELETE');
    borrar.flush(null, { status: 204, statusText: 'No Content' });

    const toast = TestBed.inject(NsToastService).visibles().at(-1)!;
    expect(toast.titulo).toBe('Comida eliminada');
    expect(toast.accion?.texto).toBe('Deshacer');
    toast.accion!.ejecutar();

    const registrar = http.expectOne((r) => r.method === 'POST' && r.url === URL);
    expect(registrar.request.body).toEqual({
      fecha: HOY,
      hora: '08:30:00',
      tipoComida: 'DESAYUNO',
      notas: 'Antes de entrenar',
      alimentos: [{ alimentoId: 'avena', cantidad: 60, unidad: 'g' }],
    });
    registrar.flush(comida('c9', HOY), { status: 201, statusText: 'Created' });
    await fixture.whenStable();
    expect(store.diasVisibles()[0].comidas.map((c) => c.id)).toEqual(['c9']);
  });

  it('si el DELETE falla, la comida vuelve a su sitio', async () => {
    const original = comida('c1', HOY);
    const fixture = await crear([dia(HOY, [original])]);
    (fixture.componentInstance as unknown as { eliminar(c: RegistroComidaResponse): void }).eliminar(original);
    http.expectOne(`${URL}/c1`).flush({ title: 'Error' }, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('app-meal-card').length).toBe(1);
    expect(TestBed.inject(NsToastService).visibles().at(-1)!.tipo).toBe('error');
  });

  it('en ordenador, un único botón «Filtros» abre el mismo panel (no hay filtros en la página)', async () => {
    const fixture = await crear([dia(HOY, [comida('c1', HOY)])]);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('app-filtros-historial')).toBeNull();
    [...host.querySelectorAll('button')].find((b) => b.textContent!.includes('Filtros'))!.click();
    await new Promise((r) => setTimeout(r));
    expect(document.querySelector('.cdk-overlay-container app-filtros-historial')).not.toBeNull();
  });

  it('en móvil los filtros se abren en un bottom sheet', async () => {
    esMovil.set(true);
    const fixture = await crear([]);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('app-filtros-historial')).toBeNull();
    [...host.querySelectorAll('button')].find((b) => b.textContent!.includes('Filtros'))!.click();
    await new Promise((r) => setTimeout(r));
    expect(document.querySelector('.cdk-overlay-container app-filtros-historial')).not.toBeNull();
  });
});

describe('Panel «Filtros»', () => {
  async function abrirPanel(): Promise<HTMLElement> {
    const fixture = await crear([dia(HOY, [comida('c1', HOY)])]);
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')]
      .find((b) => b.textContent!.includes('Filtros'))!
      .click();
    await new Promise((r) => setTimeout(r));
    return document.querySelector('.cdk-overlay-container app-filtros-sheet') as HTMLElement;
  }
  const boton = (raiz: HTMLElement, texto: string) =>
    [...raiz.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.trim().startsWith(texto))!;
  const refrescar = () => TestBed.inject(ApplicationRef).tick();

  it('cuenta los filtros elegidos y marca las casillas con aria-pressed', async () => {
    const panel = await abrirPanel();
    expect(panel.querySelector('.ns-fp__contador')).toBeNull();
    expect(boton(panel, 'Limpiar todo').disabled).toBe(true);

    boton(panel, 'Cena').click();
    refrescar();
    boton(panel, 'Foto').click();
    refrescar();
    expect(panel.querySelector('.ns-fp__contador')!.textContent!.trim()).toBe('2');
    expect(boton(panel, 'Cena').getAttribute('aria-pressed')).toBe('true');
    expect(boton(panel, 'Todos').getAttribute('aria-pressed')).toBe('false');
    expect(boton(panel, 'Limpiar todo').disabled).toBe(false);

    boton(panel, 'Limpiar todo').click();
    refrescar();
    expect(panel.querySelector('.ns-fp__contador')).toBeNull();
    expect(boton(panel, 'Todos').getAttribute('aria-pressed')).toBe('true');
  });

  it('un rango no válido se marca y desactiva "Aplicar filtros"; al aplicar se filtra', async () => {
    const panel = await abrirPanel();
    const [desde, hasta] = [...panel.querySelectorAll<HTMLInputElement>('input[type="date"]')];
    desde.value = HOY;
    desde.dispatchEvent(new Event('input'));
    refrescar(); // como en el navegador: la vista se actualiza entre un evento y el siguiente
    hasta.value = AYER;
    hasta.dispatchEvent(new Event('input'));
    refrescar();
    expect(panel.querySelector('.ns-fh__seccion--error')).not.toBeNull();
    expect(panel.textContent).toContain('La fecha de inicio debe ser anterior a la de fin.');
    expect(boton(panel, 'Aplicar filtros').disabled).toBe(true);

    boton(panel, '7').click(); // atajo "7 días": rango válido otra vez
    refrescar();
    boton(panel, 'Foto').click();
    refrescar();
    expect(boton(panel, 'Aplicar filtros').disabled).toBe(false);
    boton(panel, 'Aplicar filtros').click();
    // Cambian las fechas: se vuelve a pedir el historial con el nuevo rango.
    const [req] = historial();
    expect(req.request.params.get('desde')).toBe(sumarDias(HOY, -6));
  });
});

describe('HistorialComidasStore', () => {
  function crearStore(): HistorialComidasStore {
    const store = TestBed.runInInjectionContext(() => new HistorialComidasStore());
    store.cargar();
    historial()[0].flush([dia(HOY, [comida('c1', HOY)])]);
    return store;
  }

  it('si los 30 días anteriores están vacíos, salta el hueco hasta la comida más reciente de antes', () => {
    const store = crearStore();
    let terminado = false;
    store.cargarMas().subscribe(() => (terminado = true));
    historial()[0].flush([]); // del día -59 al -30: nada
    // Sondeo del año anterior (de -424 a -60), en tramos de 92 días.
    const sondeo = historial();
    expect(sondeo[0].request.params.get('hasta')).toBe(sumarDias(HOY, -60));
    const antiguo = sumarDias(HOY, -100);
    sondeo[0].flush([]);
    sondeo[1].flush([dia(antiguo, [comida('c0', antiguo)])]);
    sondeo.slice(2).forEach((r) => r.flush([]));
    expect(terminado).toBe(true);
    expect(store.finHistorial()).toBe(false);
    expect(store.desdeCargado()).toBe(sumarDias(antiguo, -29));
    expect(store.diasVisibles().map((d) => d.fecha)).toEqual([HOY, antiguo]);
  });

  it('si no hay comidas en el año anterior, marca el final del historial', () => {
    const store = crearStore();
    store.cargarMas().subscribe();
    historial()[0].flush([]);
    historial().forEach((r) => r.flush([]));
    expect(store.finHistorial()).toBe(true);
    // El periodo visible solo crece el tramo pedido, no el año del sondeo.
    expect(store.desdeCargado()).toBe(sumarDias(HOY, -59));
  });

  it('parte en tramos de 92 días los rangos más largos', () => {
    const store = TestBed.runInInjectionContext(() => new HistorialComidasStore());
    store.filtros.set({ desde: '2026-01-01', hasta: '2026-12-31', tipo: null, origenes: [] });
    store.cargar();
    const reqs = historial();
    expect(reqs.map((r) => [r.request.params.get('desde'), r.request.params.get('hasta')])).toEqual([
      ['2026-10-01', '2026-12-31'],
      ['2026-07-01', '2026-09-30'],
      ['2026-03-31', '2026-06-30'],
      ['2026-01-01', '2026-03-30'],
    ]);
    reqs.forEach((r) => r.flush([]));
    // Sin comidas en el rango: se comprueba si hay alguna (recientes) antes de pintar el estado.
    expect(store.estado()).toBe('cargando');
    recientes()[0].flush([]);
    expect(store.estado()).toBe('listo');
    expect(store.sinHistorial()).toBe(true);
  });
});

describe('errorRango', () => {
  it('valida orden, máximo mañana y 92 días', () => {
    const max = sumarDias(HOY, 1);
    expect(errorRango(sumarDias(HOY, -91), HOY, max)).toBeNull();
    expect(errorRango(sumarDias(HOY, -92), HOY, max)).toContain('92 días');
    expect(errorRango(HOY, AYER, max)).toContain('anterior');
    expect(errorRango(HOY, sumarDias(HOY, 2), max)).toContain('mañana');
  });
});

describe('peticionDesdeRespuesta', () => {
  it('omite los alimentos sin alimentoId y usa OTRO si no hay tipo', () => {
    const c = comida('c1', HOY, { tipoComida: null, hora: null, notas: null });
    c.alimentos.push({ ...c.alimentos[0], id: 'x', alimentoId: null, nombre: 'Salsa' });
    expect(peticionDesdeRespuesta(c)).toEqual({
      peticion: { fecha: HOY, tipoComida: 'OTRO', alimentos: [{ alimentoId: 'avena', cantidad: 60, unidad: 'g' }] },
      omitidos: ['Salsa'],
    });
  });
});
