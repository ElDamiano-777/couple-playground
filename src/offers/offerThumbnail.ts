/** Compress the photo selected for this one product before it leaves the phone. */
export async function offerThumbnail(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context || !image.naturalWidth || !image.naturalHeight) throw new Error('Invalid product photo');
    for (const max of [200, 160, 128, 96]) {
      const ratio = Math.min(1, max / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/jpeg', 0.67);
      if (data.startsWith('data:image/jpeg;base64,') && data.length <= 27331) return data;
    }
    throw new Error('Product photo is too large');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A saved purchase can retain one of the public retailer URLs after an offer expires. */
export function safeOfferPhoto(value: string | undefined) {
  if (!value) return null;
  if (/^https:\/\/(?:kaufland\.media\.schwarz\/is\/image\/schwarz\/|dm\.emea\.cms\.aldi\.cx\/is\/image\/aldiprodeu\/product\/)/.test(value)) return value;
  return null;
}
