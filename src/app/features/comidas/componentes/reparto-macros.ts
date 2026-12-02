/** Reparto de la energía entre los macros, en % enteros (4 kcal/g proteína e hidratos, 9 kcal/g grasa). */
export interface RepartoMacros {
  proteina: number;
  carbohidratos: number;
  grasa: number;
}

export function repartoMacros(n: { proteina: number; carbohidratos: number; grasa: number }): RepartoMacros {
  const p = Math.max(0, n.proteina) * 4;
  const hc = Math.max(0, n.carbohidratos) * 4;
  const g = Math.max(0, n.grasa) * 9;
  const total = p + hc + g;
  if (!(total > 0)) return { proteina: 0, carbohidratos: 0, grasa: 0 };
  return {
    proteina: Math.round((p / total) * 100),
    carbohidratos: Math.round((hc / total) * 100),
    grasa: Math.round((g / total) * 100),
  };
}
