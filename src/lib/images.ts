export const PENDING_PHOTO_KEY = "sc.pendingProfilePhoto";

/** Reduce y recomprime una imagen en el navegador (también elimina los metadatos EXIF, como la ubicación GPS). */
export async function compressImage(file: File | Blob, maxSide = 1600, quality = 0.85): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", quality);
}

export async function compressToBlob(file: File | Blob, maxSide = 1600, quality = 0.85): Promise<Blob> {
  const url = await compressImage(file, maxSide, quality);
  return (await fetch(url)).blob();
}

export function randomName(ext = "jpg") {
  return `${crypto.randomUUID()}.${ext}`;
}
