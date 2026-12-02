import type { Alergeno } from '@core/models';

/** Icono de cada alérgeno (los 14 de declaración obligatoria). */
export const ICONOS_ALERGENO: Record<Alergeno, string> = {
  GLUTEN: 'wheat',
  CRUSTACEOS: 'shrimp',
  HUEVOS: 'egg',
  PESCADO: 'fish',
  CACAHUETES: 'nut',
  SOJA: 'bean',
  LACTEOS: 'milk',
  FRUTOS_DE_CASCARA: 'tree-deciduous',
  APIO: 'leafy-green',
  MOSTAZA: 'flower-2',
  SESAMO: 'grip',
  SULFITOS: 'wine',
  ALTRAMUCES: 'sprout',
  MOLUSCOS: 'shell',
};
