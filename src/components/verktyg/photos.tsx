'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { usePhotoUrls } from '@/lib/verktyg/photos';

/** Picks condition photos before a registration. Files stay on the device until the registration is sent. */
export function PhotoPicker({
  files,
  onChange,
  max = 6,
  big = false,
  label = 'Ta bild på skicket',
}: {
  files: File[];
  onChange: (files: File[]) => void;
  max?: number;
  big?: boolean;
  label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const add = (list: FileList | null) => {
    const picked = Array.from(list ?? []).filter((f) => f.type.startsWith('image/'));
    if (picked.length) onChange([...files, ...picked].slice(0, max));
  };

  return (
    <div>
      <div className={`grid gap-2 ${big ? 'grid-cols-3' : 'grid-cols-4 sm:grid-cols-5'}`}>
        {previews.map((url, i) => (
          <div key={url} className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview of a picked file */}
            <img src={url} alt={`Bild ${i + 1}`} className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(files.filter((_, j) => j !== i))}
              className="absolute top-1 right-1 w-6 h-6 rounded-full bg-white/90 shadow flex items-center justify-center cursor-pointer"
              aria-label={`Ta bort bild ${i + 1}`}
            >
              <X className="w-3.5 h-3.5 text-slate-700" />
            </button>
          </div>
        ))}
        {files.length < max && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className={`aspect-square rounded-xl border-2 border-dashed border-slate-300 bg-white flex flex-col items-center justify-center gap-1 text-slate-500 hover:border-blue-400 hover:text-blue-600 active:bg-slate-50 cursor-pointer ${files.length === 0 && big ? 'col-span-3 aspect-auto h-24 flex-row gap-2.5' : ''}`}
          >
            <Camera className={files.length === 0 && big ? 'w-6 h-6' : 'w-5 h-5'} aria-hidden />
            <span className={files.length === 0 && big ? 'text-[15px] font-semibold' : 'text-[10.5px] font-medium'}>
              {files.length === 0 ? label : 'Fler'}
            </span>
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        className="hidden"
        onChange={(e) => { add(e.target.files); e.target.value = ''; }}
      />
    </div>
  );
}

/** Thumbnails of stored photos; a tap opens them full screen. */
export function PhotoStrip({ paths, size = 'w-14 h-14' }: { paths: string[]; size?: string }) {
  const urls = usePhotoUrls(paths);
  const [open, setOpen] = useState<number | null>(null);
  if (paths.length === 0) return null;
  return (
    <>
      <div className="flex flex-wrap gap-1.5 mt-1.5">
        {paths.map((p, i) => (
          <button
            key={p}
            type="button"
            onClick={(e) => { e.stopPropagation(); setOpen(i); }}
            className={`${size} rounded-lg overflow-hidden bg-slate-100 border border-slate-200 cursor-zoom-in`}
            aria-label={`Visa bild ${i + 1}`}
          >
            {urls[i] ? (
              // eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage
              <img src={urls[i]} alt="" className="w-full h-full object-cover" loading="lazy" />
            ) : <span className="block w-full h-full animate-pulse bg-slate-200" />}
          </button>
        ))}
      </div>
      {open !== null && urls.every(Boolean) && (
        <Lightbox urls={urls as string[]} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

function Lightbox({ urls, index, onIndex, onClose }: { urls: string[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && index < urls.length - 1) onIndex(index + 1);
      if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, urls.length, onIndex, onClose]);

  return (
    <div className="fixed inset-0 z-[80] bg-black/90 flex items-center justify-center" role="dialog" aria-modal="true" aria-label="Bild" onClick={onClose}>
      {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage */}
      <img src={urls[index]} alt="" className="max-w-[94vw] max-h-[86vh] object-contain rounded-lg" onClick={(e) => e.stopPropagation()} />
      <button onClick={onClose} className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer" aria-label="Stäng">
        <X className="w-5 h-5" />
      </button>
      {index > 0 && (
        <button onClick={(e) => { e.stopPropagation(); onIndex(index - 1); }} className="absolute left-3 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer" aria-label="Föregående">
          <ChevronLeft className="w-5 h-5" />
        </button>
      )}
      {index < urls.length - 1 && (
        <button onClick={(e) => { e.stopPropagation(); onIndex(index + 1); }} className="absolute right-3 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer" aria-label="Nästa">
          <ChevronRight className="w-5 h-5" />
        </button>
      )}
      <p className="absolute bottom-4 text-[12px] text-white/70">{index + 1} / {urls.length}</p>
    </div>
  );
}
