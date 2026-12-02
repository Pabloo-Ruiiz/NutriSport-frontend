/** Foto de perfil (FotoPerfilService): recorte cuadrado y validación en el cliente. */
/** Lado de la foto de perfil guardada (px): nítida en avatares de hasta ~160 px en pantallas retina. */
const LADO_PX = 320;
const CALIDAD_JPEG = 0.85;

/** Tamaño máximo del archivo de origen (antes de recortar y reducir). */
export const MAX_BYTES_FOTO_PERFIL = 15 * 1024 * 1024;

/**
 * Recorta el centro en cuadrado y lo reduce a 320 × 320 en JPEG: unos 30–40 kB en data URL, que
 * caben sin problema en localStorage.
 */
export function recortarCuadrado(fuente: CanvasImageSource, ancho: number, alto: number, espejo = false): string {
  const lienzo = document.createElement('canvas');
  lienzo.width = LADO_PX;
  lienzo.height = LADO_PX;

  const contexto = lienzo.getContext('2d');
  if (contexto === null) throw new Error('El navegador no permite procesar imágenes');

  const lado = Math.min(ancho, alto);
  // JPEG no admite transparencia: sin este fondo, las zonas transparentes saldrían negras.
  contexto.fillStyle = '#ffffff';
  contexto.fillRect(0, 0, LADO_PX, LADO_PX);
  // La cámara frontal se ve en espejo: la foto se guarda igual que se ve en la vista previa.
  if (espejo) {
    contexto.translate(LADO_PX, 0);
    contexto.scale(-1, 1);
  }
  contexto.drawImage(fuente, (ancho - lado) / 2, (alto - lado) / 2, lado, lado, 0, 0, LADO_PX, LADO_PX);

  return lienzo.toDataURL('image/jpeg', CALIDAD_JPEG);
}

/** Lee un archivo de imagen (respetando la orientación EXIF) y lo devuelve recortado en cuadrado. */
export async function archivoACuadrado(archivo: Blob): Promise<string> {
  const imagen = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  try {
    return recortarCuadrado(imagen, imagen.width, imagen.height);
  } finally {
    imagen.close();
  }
}

/** Por qué no se acepta un archivo como foto de perfil, o null si vale. */
export function motivoFotoNoValida(archivo: File): string | null {
  if (!archivo.type.startsWith('image/')) return 'El archivo no es una imagen. Elige una foto JPG, PNG o WebP.';
  if (archivo.size > MAX_BYTES_FOTO_PERFIL) return 'La imagen pesa más de 15 MB. Elige una más ligera.';
  return null;
}
