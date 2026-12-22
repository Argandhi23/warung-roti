import { STORAGE_BUCKET, supabase } from './supabase';
import { slugify } from './format';

const MAX_INPUT_BYTES = 5 * 1024 * 1024; // 5 MB (matches bucket limit)
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_DIMENSION = 1000;

export interface UploadImageResult {
  publicUrl: string;
  storagePath: string;
}

/**
 * Resizes and compresses an image client-side to keep Supabase Storage & bandwidth tiny.
 */
async function compressImage(file: File): Promise<{ blob: Blob; ext: string; mime: string }> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error('Format foto harus JPG, PNG, atau WebP.');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('Ukuran file maksimal 5 MB.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      el.src = bitmapUrl;
    });

    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { blob: file, ext: file.type.split('/')[1] || 'jpg', mime: file.type };
    }

    ctx.drawImage(img, 0, 0, width, height);

    const webpBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.82),
    );
    if (webpBlob && webpBlob.type === 'image/webp') {
      return { blob: webpBlob, ext: 'webp', mime: 'image/webp' };
    }

    const jpegBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.84),
    );
    if (jpegBlob) {
      return { blob: jpegBlob, ext: 'jpg', mime: 'image/jpeg' };
    }

    return { blob: file, ext: file.type.split('/')[1] || 'jpg', mime: file.type };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function uploadCatalogImage(
  file: File,
  folder: 'products' | 'brand',
  label: string,
): Promise<UploadImageResult> {
  const { blob, ext, mime } = await compressImage(file);
  const safeBase = slugify(label).slice(0, 48);
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const storagePath = `${folder}/${safeBase}-${uniqueSuffix}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, blob, {
      contentType: mime,
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Upload foto gagal: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
  return {
    publicUrl: data.publicUrl,
    storagePath,
  };
}

export async function deleteCatalogImage(storagePath: string | null | undefined): Promise<void> {
  if (!storagePath) return;
  const { error } = await supabase.storage.from(STORAGE_BUCKET).remove([storagePath]);
  if (error) {
    // Non-fatal cleanup warning; DB state remains consistent
    console.warn('Gagal menghapus file lama di Storage:', error.message);
  }
}
