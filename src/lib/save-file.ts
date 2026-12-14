/**
 * Entrega un fichero al usuario: en el iPad, con el menú de compartir (Guardar en
 * Archivos, AirDrop…); en el Mac, como descarga. Devuelve false si lo canceló.
 */
export async function saveFile(name: string, type: string, content: BlobPart): Promise<boolean> {
  const file = new File([content], name, { type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if ((error as DOMException).name === 'AbortError') return false;
      // Si compartir falla por otro motivo, se intenta la descarga.
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}

/** "2026-12-14", en hora local. */
export const dateStamp = (date = new Date()) => date.toLocaleDateString('sv-SE');

export const safeName = (name: string) => name.replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '') || 'lista';
