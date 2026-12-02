import { TestBed } from '@angular/core/testing';
import { provideLucideIcons } from '@lucide/angular';

import { ICONOS_APP } from '@shared/design/iconos';
import { portadaReceta } from './portada-receta';
import { NsRecipeImageComponent } from './recipe-image.component';

describe('portadaReceta', () => {
  it('toma el ingrediente principal del nombre (el primero que aparece) y hasta dos más', () => {
    expect(portadaReceta('Pollo a la plancha con arroz y brócoli')).toMatchObject({
      principal: 'drumstick',
      secundarios: ['wheat', 'salad'],
      grupo: 'proteina',
    });
    expect(portadaReceta('Gachas de avena con plátano y crema de cacahuete')).toMatchObject({
      principal: 'wheat',
      secundarios: ['banana', 'nut'],
      grupo: 'hidratos',
    });
    expect(portadaReceta('Yogur griego con frutos rojos y granola').principal).toBe('milk');
    expect(portadaReceta('Salmón al horno con patata').principal).toBe('fish');
    // Palabras dentro de otras no cuentan: «recuperación» no es «pera», ni «crema de cacahuete» una sopa
    expect(portadaReceta('Batido de recuperación de plátano y proteína').secundarios).toEqual(['banana']);
  });

  it('sin pistas en el nombre usa la categoría (también en inglés) y, si no, el gorro de chef', () => {
    expect(portadaReceta('Teriyaki', 'Chicken')).toMatchObject({ principal: 'drumstick', secundarios: [] });
    expect(portadaReceta('Receta misteriosa')).toMatchObject({ principal: 'chef-hat', grupo: 'otro' });
  });

  it('es determinista: la misma receta, la misma portada', () => {
    expect(portadaReceta('Tofu salteado con arroz integral')).toEqual(
      portadaReceta('Tofu salteado con arroz integral'),
    );
  });
});

describe('NsRecipeImageComponent', () => {
  async function crear(src: string | null) {
    TestBed.configureTestingModule({ providers: [provideLucideIcons(...ICONOS_APP)] });
    const fixture = TestBed.createComponent(NsRecipeImageComponent);
    fixture.componentRef.setInput('src', src);
    fixture.componentRef.setInput('nombre', 'Lentejas estofadas con verduras');
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('sin foto pinta la portada ilustrada con su nombre accesible', async () => {
    const { el } = await crear(null);
    expect(el.querySelector('img')).toBeNull();
    const portada = el.querySelector('.ns-ri__portada')!;
    expect(portada.getAttribute('aria-label')).toBe('Ilustración de Lentejas estofadas con verduras');
    expect(portada.classList).toContain('ns-ri__portada--hidratos');
  });

  it('si la foto falla, cambia a la portada', async () => {
    const { fixture, el } = await crear('https://ejemplo.invalid/foto.jpg');
    const img = el.querySelector('img')!;
    expect(img.alt).toBe('Lentejas estofadas con verduras');
    img.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('.ns-ri__portada')).not.toBeNull();
  });
});
