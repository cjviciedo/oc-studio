import { supabase } from './supabase';

export const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

export function checkFile(file: File): string | null {
  if (!TYPES.includes(file.type)) return 'Please choose a PNG, JPG, WebP or GIF image.';
  if (file.size > MAX_BYTES) return 'That image is over 10 MB. Try a smaller one.';
  return null;
}

/** Uploads into <bucket>/<userId>/<random>.<ext> and returns the storage path. */
export async function uploadImage(bucket: 'character-images' | 'pin-images', userId: string, file: File) {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type });
  if (error) throw error;
  return path;
}

/** Private buckets need signed URLs. Returns a map of path -> URL (valid for 1 hour). */
export async function signedUrls(bucket: 'character-images' | 'pin-images', paths: string[]) {
  const unique = [...new Set(paths.filter(Boolean))];
  if (!unique.length) return {} as Record<string, string>;
  const { data, error } = await supabase.storage.from(bucket).createSignedUrls(unique, 3600);
  if (error) throw error;
  const out: Record<string, string> = {};
  for (const d of data) if (d.signedUrl && d.path) out[d.path] = d.signedUrl;
  return out;
}

/**
 * Finds up to `count` dominant colours by bucketing pixels.
 * Runs in the browser, so palettes work before the ML service exists.
 */
export async function extractPalette(file: File, count = 6): Promise<string[]> {
  const bitmap = await createImageBitmap(file);
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  ctx.drawImage(bitmap, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);
  const buckets = new Map<string, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue; // skip transparent pixels
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const key = `${r >> 5},${g >> 5},${b >> 5}`;
    const e = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    e.n++; e.r += r; e.g += g; e.b += b;
    buckets.set(key, e);
  }
  const hex = (v: number) => Math.round(v).toString(16).padStart(2, '0');
  return [...buckets.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, count)
    .map((e) => `#${hex(e.r / e.n)}${hex(e.g / e.n)}${hex(e.b / e.n)}`);
}
