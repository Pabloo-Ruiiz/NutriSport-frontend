import type { EntrenamientoResponse } from '../models';
import { conNombreEntrenamiento, conNombreTipo, nombreDeporte } from './deportes';

describe('Nombres de deporte', () => {
  it('usa el nombre corto de los deportes principales', () => {
    expect(nombreDeporte('CARRERA_9_7KMH', 'Carrera 9,7 km/h')).toBe('Carrera');
    expect(nombreDeporte('FUERZA_MODERADA', 'Entrenamiento de fuerza moderado')).toBe('Gimnasio');
    expect(nombreDeporte('CAMINAR_5_6KMH')).toBe('Caminar');
  });

  it('en el resto, el nombre del servidor o el código', () => {
    expect(nombreDeporte('YOGA', 'Yoga')).toBe('Yoga');
    expect(nombreDeporte('YOGA')).toBe('Yoga'.toUpperCase());
    expect(nombreDeporte(null)).toBe('');
  });

  it('normaliza tipos y entrenamientos sin tocar el código', () => {
    expect(
      conNombreTipo({ codigo: 'CICLISMO_16_19KMH', nombre: 'Ciclismo 16-19 km/h', met: 6.8, categoria: null }),
    ).toEqual({
      codigo: 'CICLISMO_16_19KMH',
      nombre: 'Ciclismo',
      met: 6.8,
      categoria: null,
    });
    const e = {
      tipoActividadCodigo: 'NATACION_MODERADA',
      tipoActividadNombre: 'Natación moderada',
    } as EntrenamientoResponse;
    expect(conNombreEntrenamiento(e)).toMatchObject({
      tipoActividadCodigo: 'NATACION_MODERADA',
      tipoActividadNombre: 'Natación',
    });
  });
});
