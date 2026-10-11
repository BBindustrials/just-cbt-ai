/**
 * Compresses an image to fit within a target size and max dimension.
 * Returns a Blob, its size in KB, and a data URL for preview.
 */
export async function compressImage(
  file: File,
  maxDimension = 1080,
  targetKB = 250
): Promise<{ blob: Blob; sizeKB: number; dataUrl: string }> {
  const img = await loadImage(file);

  // Scale down if larger than maxDimension
  let { width, height } = img;
  if (width > maxDimension || height > maxDimension) {
    const ratio = Math.min(maxDimension / width, maxDimension / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get canvas context');

  // Better downscaling quality
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  // Try JPEG quality starting at 0.85, stepping down until ≤ targetKB
  let quality = 0.85;
  let blob = await canvasToBlob(canvas, 'image/jpeg', quality);

  while (blob.size / 1024 > targetKB && quality > 0.25) {
    quality -= 0.1;
    blob = await canvasToBlob(canvas, 'image/jpeg', quality);
  }

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  return { blob, sizeKB: Math.round(blob.size / 1024), dataUrl };
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('canvas.toBlob failed'))),
      type,
      quality
    );
  });
}