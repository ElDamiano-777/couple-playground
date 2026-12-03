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

// Only change after written permission for Bonial product-image display is confirmed.
const BONIAL_IMAGES_ENABLED = false;
const bonialProductImage = /^https:\/\/content-media\.bonial\.biz\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.jpg$/;

/** Prevent unapproved Bonial images from being displayed or copied into purchase plans. */
export function displayOfferPhoto(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.hostname === 'content-media.bonial.biz' || url.hostname.endsWith('.bonial.biz')) {
      return BONIAL_IMAGES_ENABLED && bonialProductImage.test(value) ? value : null;
    }
  } catch { /* Existing screenshot data URLs are intentionally supported. */ }
  return value;
}

/** A saved purchase can retain one of the public retailer URLs after an offer expires. */
export function safeOfferPhoto(value: string | undefined) {
  if (!value) return null;
  if (BONIAL_IMAGES_ENABLED && bonialProductImage.test(value)) return value;
  if (/^https:\/\/kaufland\.media\.schwarz\/is\/image\/schwarz\/[A-Za-z0-9_-]+\?[A-Za-z0-9+/=]+$/.test(value) || /^https:\/\/dm\.emea\.cms\.aldi\.cx\/is\/image\/aldiprodeu\/product\/[^"?#\s]+$/.test(value)) return value;
  return null;
}
