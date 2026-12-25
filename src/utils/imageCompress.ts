/**
 * Client-side photo compression utility for mobile camera & gallery uploads.
 * Keeps output below ~110 KB so product images stay fast and safe in Firestore/localStorage.
 */

export interface ImageCompressOptions {
  maxDimension?: number;
  quality?: number;
  maxBytes?: number;
}

export interface CompressedImageResult {
  dataUrl: string;
  bytes: number;
  width: number;
  height: number;
  mimeType: string;
}

const ACCEPTED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/heic',
  'image/heif',
]);

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

export function formatFileSizeKb(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = Math.round(bytes / 1024);
  return `${kb} KB`;
}

function loadFileIntoImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () =>
        reject(new Error('Formato de imagem não suportado pelo navegador. Use JPG, PNG ou WebP.'));
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function encodeCanvasBestFormat(
  canvas: HTMLCanvasElement,
  quality: number
): { dataUrl: string; mimeType: string; bytes: number } {
  const webpUrl = canvas.toDataURL('image/webp', quality);
  if (webpUrl.startsWith('data:image/webp')) {
    return {
      dataUrl: webpUrl,
      mimeType: 'image/webp',
      bytes: estimateDataUrlBytes(webpUrl),
    };
  }
  const jpegUrl = canvas.toDataURL('image/jpeg', quality);
  return {
    dataUrl: jpegUrl,
    mimeType: 'image/jpeg',
    bytes: estimateDataUrlBytes(jpegUrl),
  };
}

/**
 * Resizes an image file proportionally to maxDimension (default 840px) and compresses
 * to WebP (with JPEG fallback) staying under maxBytes (default 110 KB).
 */
export async function compressImageFileToDataUrl(
  file: File,
  options: ImageCompressOptions = {}
): Promise<CompressedImageResult> {
  const maxDimension = options.maxDimension ?? 840;
  const initialQuality = options.quality ?? 0.82;
  const maxBytes = options.maxBytes ?? 110 * 1024;

  const mimeLower = (file.type || '').toLowerCase();
  if (mimeLower && !mimeLower.startsWith('image/') && !ACCEPTED_TYPES.has(mimeLower)) {
    throw new Error('Escolha um arquivo de foto válido (JPG, PNG ou WebP).');
  }

  const img = await loadFileIntoImage(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('Não conseguimos ler as dimensões desta foto.');
  }

  const renderAtScale = (limitPx: number) => {
    const scale = Math.min(1, limitPx / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas indisponível para otimizar a foto.');
    }

    // Warm porcelain matte behind any transparent PNG before compression
    ctx.fillStyle = '#FEFCF9';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    return { canvas, width: targetW, height: targetH };
  };

  let { canvas, width, height } = renderAtScale(maxDimension);
  let quality = initialQuality;
  let result = encodeCanvasBestFormat(canvas, quality);

  // Step quality down smoothly if still above maxBytes
  while (result.bytes > maxBytes && quality > 0.36) {
    quality = Math.max(0.36, Number((quality - 0.1).toFixed(2)));
    result = encodeCanvasBestFormat(canvas, quality);
  }

  // If still above maxBytes (very detailed texture), gently reduce max dimension
  if (result.bytes > maxBytes) {
    const reduced = renderAtScale(Math.min(640, Math.round(maxDimension * 0.72)));
    canvas = reduced.canvas;
    width = reduced.width;
    height = reduced.height;
    result = encodeCanvasBestFormat(canvas, 0.58);
  }

  return {
    dataUrl: result.dataUrl,
    bytes: result.bytes,
    width,
    height,
    mimeType: result.mimeType,
  };
}
