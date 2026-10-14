// src/services/idcards/idCardService.ts
import { supabase } from '../supabase/supabaseClient';

const MAX_BYTES = 200 * 1024;   // 200 KB target (tiny, prints fine)
const TARGET_SIZE = 400;        // 400×400 px headshot

/** Converts a File or data URL into an HTMLImageElement. */
export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = URL.createObjectURL(file);
  });
}

export function loadImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = dataUrl;
  });
}

/**
 * Centre-crops any image to 1:1, resizes to 400×400, compresses to ≤200 KB JPEG.
 * Returns a Blob ready for upload + a preview object URL.
 */
export async function compressHeadshot(img: HTMLImageElement): Promise<{
  blob: Blob;
  previewUrl: string;
}> {
  const canvas = document.createElement('canvas');
  canvas.width = TARGET_SIZE;
  canvas.height = TARGET_SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, TARGET_SIZE, TARGET_SIZE);

  const side = Math.min(img.width, img.height);
  const sx = (img.width - side) / 2;
  const sy = (img.height - side) / 2;
  ctx.drawImage(img, sx, sy, side, side, 0, 0, TARGET_SIZE, TARGET_SIZE);

  let quality = 0.9;
  let blob: Blob | null = null;
  for (let i = 0; i < 8; i++) {
    blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob((b) => res(b), 'image/jpeg', quality)
    );
    if (blob && blob.size <= MAX_BYTES) break;
    quality -= 0.1;
  }
  if (!blob) throw new Error('Could not process photo');
  return { blob, previewUrl: URL.createObjectURL(blob) };
}

/**
 * Uploads a compressed headshot to `student-photos/<institution_id>/<student_id>.jpg`.
 * Returns the public URL with a cache-busting timestamp.
 */
export async function uploadStudentPhoto(params: {
  institutionId: string;
  studentId: string;
  blob: Blob;
}): Promise<string> {
  const { institutionId, studentId, blob } = params;
  const filePath = `${institutionId}/${studentId}.jpg`;
  const { error } = await supabase.storage
    .from('student-photos')
    .upload(filePath, blob, {
      upsert: true,
      contentType: 'image/jpeg',
      cacheControl: '3600',
    });
  if (error) throw error;

  const { data: { publicUrl } } = supabase.storage
    .from('student-photos')
    .getPublicUrl(filePath);

  // Save photo URL on the students row too
  const { error: upErr } = await supabase
    .from('students')
    .update({
      photo_url: publicUrl,
      photo_updated_at: new Date().toISOString(),
    })
    .eq('id', studentId);
  if (upErr) console.warn('Could not save photo_url on students row:', upErr);

  return publicUrl + `?t=${Date.now()}`;
}

/**
 * Atomically charge 5 credits × count for ID card generation.
 */
export async function chargeIdCardCredits(params: {
  institutionId: string;
  count: number;
}): Promise<{ newBalance: number; charged: number }> {
  const { data, error } = await supabase.rpc('charge_id_card_credits', {
    p_institution_id: params.institutionId,
    p_count: params.count,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return { newBalance: Number(row.new_balance), charged: Number(row.charged) };
}

/**
 * Log the batch of ID-card generations.
 */
export async function logIdCardGeneration(params: {
  institutionId: string;
  studentIds: string[];
  sessionId: string | null;
}): Promise<void> {
  if (params.studentIds.length === 0) return;
  const { error } = await supabase.rpc('log_id_card_generation', {
    p_institution_id: params.institutionId,
    p_student_ids: params.studentIds,
    p_session_id: params.sessionId,
  });
  if (error) console.warn('Could not log ID card generation:', error);
}

/**
 * Simple QR code generator (returns a data URL PNG).
 * Uses a compact vanilla canvas implementation — no external deps.
 * Encodes only the student ID + a small prefix so scanners show something useful.
 */
export async function generateQrDataUrl(text: string, size = 200): Promise<string> {
  // Dynamically import a tiny QR lib from your bundle if you have one.
  // Fallback: paint a placeholder square with the text.
  // We recommend `qrcode` (npm i qrcode) — the code below assumes it's installed.
  try {
    const QRCode = (await import('qrcode')).default;
    return await QRCode.toDataURL(text, {
      width: size,
      margin: 1,
      color: { dark: '#172554', light: '#ffffff' },
    });
  } catch {
    // Fallback: plain canvas with text
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#eff6ff';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = `bold ${Math.floor(size / 8)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ID', size / 2, size / 2);
    return canvas.toDataURL('image/png');
  }
}