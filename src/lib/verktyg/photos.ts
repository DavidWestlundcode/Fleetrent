'use client';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

// Condition photos for tools live in the same private bucket as the rental pickup/return photos,
// under {organization_id}/verktyg/{tool_id}/. The bucket's policies already limit every read and
// write to the signed-in user's own organization folder. The database stores the path; a
// short-lived signed URL is made when a photo is shown.

const BUCKET = 'machine-photos';
const MAX_SIDE = 1600;
const QUALITY = 0.72;
const SIGNED_SECONDS = 60 * 60;

/** Shrinks a camera photo to at most 1600 px on the long side as JPEG: a few hundred kB instead of several MB. */
export async function compressPhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Filen är ingen bild');
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
    if (!blob) throw new Error('toBlob');
    return blob;
  } catch {
    // Old browsers without createImageBitmap options: upload as is, unless it is huge.
    if (file.size > 12 * 1024 * 1024) throw new Error('Bilden är för stor');
    return file;
  }
}

export async function uploadToolPhotos(files: File[], orgId: string, toolId: string): Promise<string[]> {
  const supabase = createClient();
  return Promise.all(
    files.map(async (file) => {
      const blob = await compressPhoto(file);
      const path = `${orgId}/verktyg/${toolId}/${crypto.randomUUID()}.jpg`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
        contentType: 'image/jpeg',
        cacheControl: '3600',
        upsert: false,
      });
      if (error) throw new Error('Kunde inte ladda upp bilden');
      return path;
    }),
  );
}

const cache = new Map<string, { url: string; expires: number }>();
const pending = new Map<string, Promise<void>>();

async function signMissing(paths: string[]) {
  const now = Date.now();
  const missing = paths.filter((p) => {
    const hit = cache.get(p);
    return (!hit || hit.expires < now + 60_000) && !pending.has(p);
  });
  if (missing.length) {
    const job = (async () => {
      const { data } = await createClient().storage.from(BUCKET).createSignedUrls(missing, SIGNED_SECONDS);
      for (const row of data ?? []) {
        if (row.path && row.signedUrl) cache.set(row.path, { url: row.signedUrl, expires: Date.now() + SIGNED_SECONDS * 1000 });
      }
    })().finally(() => missing.forEach((p) => pending.delete(p)));
    missing.forEach((p) => pending.set(p, job));
  }
  await Promise.all(paths.map((p) => pending.get(p)).filter(Boolean));
}

/** Signed URLs for stored photo paths, index for index; undefined until signed (or if signing failed). */
export function usePhotoUrls(paths: string[]): (string | undefined)[] {
  const key = paths.join('|');
  const [urls, setUrls] = useState<(string | undefined)[]>(() => paths.map((p) => cache.get(p)?.url));

  useEffect(() => {
    if (!key) return;
    let alive = true;
    const list = key.split('|');
    signMissing(list).then(() => {
      if (alive) setUrls(list.map((p) => cache.get(p)?.url));
    }).catch(() => {});
    return () => { alive = false; };
  }, [key]);

  return key ? urls : [];
}
