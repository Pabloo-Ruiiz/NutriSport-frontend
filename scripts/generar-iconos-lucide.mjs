// Genera src/app/shared/design/iconos-lucide.ts con los DATOS (nombre y trazos SVG) de los iconos de
// Lucide que importa iconos.ts desde './iconos-lucide'.
//
// Por qué: en @lucide/angular cada icono (LucideCoffee, LucideApple…) es un componente de Angular con
// su propia plantilla compilada (~4 kB por icono en el bundle). provideLucideIcons solo necesita los
// datos, así que registrarlos como datos evita esas plantillas repetidas.
//
// Uso: añade el icono (p. ej. LucideRocket) al import de './iconos-lucide' y a ICONOS_APP en
// iconos.ts y ejecuta `npm run iconos`.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const rutaIconos = join(raiz, 'src/app/shared/design/iconos.ts');
const rutaSalida = join(raiz, 'src/app/shared/design/iconos-lucide.ts');
const rutaLucide = join(raiz, 'node_modules/@lucide/angular/fesm2022/lucide-angular.mjs');

const importacion = readFileSync(rutaIconos, 'utf8').match(/import\s*{([^}]*)}\s*from\s*'\.\/iconos-lucide'/);
if (!importacion) throw new Error("iconos.ts no importa nada de './iconos-lucide'");
const nombres = [
  ...new Set(
    importacion[1]
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean),
  ),
].sort();

const lucide = readFileSync(rutaLucide, 'utf8');

function datosIcono(nombre) {
  const inicio = `var ${nombre} = class ${nombre} extends LucideIconBase {\n\tstatic icon = `;
  const desde = lucide.indexOf(inicio);
  if (desde < 0) {
    // Nombre antiguo: `const LucideShieldAlert = LucideShieldExclamationPoint;`
    const alias = lucide.match(new RegExp(`\\nconst ${nombre} = (Lucide\\w+);`));
    if (alias) return datosIcono(alias[1]);
    throw new Error(`No existe el icono ${nombre} en @lucide/angular`);
  }
  const desdeObjeto = desde + inicio.length;
  const hasta = lucide.indexOf('\n\t};', desdeObjeto);
  // Literal de objeto del propio paquete (dependencia instalada), sin código ejecutable.
  const datos = new Function(`return (${lucide.slice(desdeObjeto, hasta + 3)});`)();
  return { name: datos.name, node: datos.node, ...(datos.aliases?.length ? { aliases: datos.aliases } : {}) };
}

const cuerpo = nombres
  .map((nombre) => `export const ${nombre}: LucideIconData = ${JSON.stringify(datosIcono(nombre))};`)
  .join('\n\n');

writeFileSync(
  rutaSalida,
  `// ARCHIVO GENERADO por scripts/generar-iconos-lucide.mjs (npm run iconos). No lo edites a mano.
// Datos de los iconos de Lucide que usa iconos.ts, sin el componente de Angular de cada uno.
import type { LucideIconData } from '@lucide/angular';

${cuerpo}
`,
);
execFileSync(process.execPath, [join(raiz, 'node_modules/prettier/bin/prettier.cjs'), '--write', rutaSalida], {
  stdio: 'inherit',
});
console.log(`${nombres.length} iconos generados en ${rutaSalida}`);
