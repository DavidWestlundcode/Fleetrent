'use client';

import { useRef, useState } from 'react';
import { CheckCircle2, ImageUp, Loader2, Trash2, XCircle } from 'lucide-react';
import { useProducts } from '@/lib/products';

// The company logo: shown in the top bar for everyone in the organization, uploaded by an
// admin under Inställningar → Företagsinformation.

const MAX_W = 800;
const MAX_H = 240;

/** The logo in the top bar. Renders nothing when the company has none or the file is gone. */
export function HeaderLogo() {
  const url = useProducts((s) => s.logoUrl);
  const [failed, setFailed] = useState<string | null>(null);
  if (!url || failed === url) return null;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- small logo from our own storage */}
      <img
        src={url}
        alt="Företagets logga"
        onError={() => setFailed(url)}
        className="h-6 md:h-8 w-auto max-w-[72px] md:max-w-[150px] object-contain shrink-0"
      />
      <span className="w-px h-6 bg-slate-200 shrink-0" aria-hidden />
    </>
  );
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const src = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(src); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(src); reject(new Error('Kunde inte läsa bilden.')); };
    img.src = src;
  });
}

/**
 * Turns any logo the browser can show (PNG, JPG, WebP, SVG) into a small PNG: trims empty
 * margins of the background colour, so the logo fills the bar, and scales down to at most
 * 800 × 240. SVGs become pictures here, so no SVG code is ever stored.
 */
async function prepareLogo(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Välj en bildfil, till exempel PNG.');
  if (file.size > 15 * 1024 * 1024) throw new Error('Bilden är för stor (max 15 MB).');
  const img = await loadImage(file);
  let w = img.naturalWidth || 600;
  let h = img.naturalHeight || 200;
  // Very large originals: draw at a working size first.
  const work = Math.min(1, 2000 / Math.max(w, h));
  w = Math.max(1, Math.round(w * work));
  h = Math.max(1, Math.round(h * work));

  const src = document.createElement('canvas');
  src.width = w;
  src.height = h;
  const sctx = src.getContext('2d', { willReadFrequently: true });
  if (!sctx) throw new Error('Webbläsaren kan inte behandla bilden.');
  sctx.drawImage(img, 0, 0, w, h);

  // Trim rows and columns that are entirely the corner's colour (transparent or a plain background).
  const { data } = sctx.getImageData(0, 0, w, h);
  const bg = [data[0], data[1], data[2], data[3]];
  const isBg = (i: number) => (bg[3] < 16
    ? data[i + 3] < 16
    : Math.abs(data[i] - bg[0]) < 12 && Math.abs(data[i + 1] - bg[1]) < 12 && Math.abs(data[i + 2] - bg[2]) < 12 && Math.abs(data[i + 3] - bg[3]) < 16);
  let top = 0, bottom = h - 1, left = 0, right = w - 1;
  const rowEmpty = (y: number) => { for (let x = 0; x < w; x++) if (!isBg((y * w + x) * 4)) return false; return true; };
  const colEmpty = (x: number) => { for (let y = top; y <= bottom; y++) if (!isBg((y * w + x) * 4)) return false; return true; };
  while (top < bottom && rowEmpty(top)) top++;
  while (bottom > top && rowEmpty(bottom)) bottom--;
  while (left < right && colEmpty(left)) left++;
  while (right > left && colEmpty(right)) right--;
  const cw = right - left + 1;
  const ch = bottom - top + 1;
  if (cw < 4 || ch < 4) throw new Error('Bilden verkar vara tom.');

  const scale = Math.min(1, MAX_W / cw, MAX_H / ch);
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(cw * scale));
  out.height = Math.max(1, Math.round(ch * scale));
  const octx = out.getContext('2d');
  if (!octx) throw new Error('Webbläsaren kan inte behandla bilden.');
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(src, left, top, cw, ch, 0, 0, out.width, out.height);
  const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Kunde inte spara bilden.');
  return blob;
}

/** Inställningar → Företagsinformation: preview, upload and remove. */
export function OrgLogoSettings({ isAdmin, companyName }: { isAdmin: boolean; companyName: string }) {
  const url = useProducts((s) => s.logoUrl);
  const setLogo = useProducts((s) => s.setLogo);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const upload = async (file: File) => {
    setBusy('upload'); setFeedback(null); setConfirmRemove(false);
    try {
      const blob = await prepareLogo(file);
      const body = new FormData();
      body.append('file', blob, 'logo.png');
      const res = await fetch('/api/org-logo', { method: 'POST', body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Kunde inte ladda upp loggan.');
      setLogo(data.url);
      setFeedback({ ok: true, msg: 'Loggan är sparad och syns nu för alla i företaget.' });
    } catch (e) {
      setFeedback({ ok: false, msg: e instanceof Error ? e.message : 'Kunde inte ladda upp loggan.' });
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy('remove'); setFeedback(null);
    try {
      const res = await fetch('/api/org-logo', { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Kunde inte ta bort loggan.');
      setLogo(null);
      setConfirmRemove(false);
      setFeedback({ ok: true, msg: 'Loggan är borttagen.' });
    } catch (e) {
      setFeedback({ ok: false, msg: e instanceof Error ? e.message : 'Kunde inte ta bort loggan.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mb-6 pb-6 border-b border-slate-100">
      <p className="block text-xs font-medium text-slate-600 mb-1.5">Logga</p>
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        {/* How it looks in the top bar */}
        <div className="flex items-center gap-3 h-14 px-4 rounded-xl border border-slate-200 bg-white min-w-0 sm:w-80">
          {url ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- preview of our own stored logo */}
              <img src={url} alt="Företagets logga" className="h-8 w-auto max-w-[150px] object-contain shrink-0" />
              <span className="w-px h-6 bg-slate-200 shrink-0" aria-hidden />
            </>
          ) : (
            <span className="flex items-center justify-center h-8 w-16 rounded-md border border-dashed border-slate-300 text-[10px] text-slate-400 shrink-0">Logga</span>
          )}
          <span className="min-w-0">
            <span className="block text-[14px] font-semibold text-slate-900 truncate">Dashboard</span>
            <span className="block text-[11px] text-slate-400 truncate">{companyName || 'Ert företag'}</span>
          </span>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={input}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }}
            />
            <button
              type="button"
              onClick={() => input.current?.click()}
              disabled={!!busy}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {busy === 'upload' ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageUp className="w-4 h-4" />}
              {busy === 'upload' ? 'Laddar upp...' : url ? 'Byt logga' : 'Ladda upp logga'}
            </button>
            {url && !confirmRemove && (
              <button
                type="button"
                onClick={() => setConfirmRemove(true)}
                disabled={!!busy}
                className="flex items-center gap-1.5 px-3 py-2 text-sm text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" /> Ta bort
              </button>
            )}
            {url && confirmRemove && (
              <span className="flex items-center gap-2 text-sm">
                <span className="text-slate-600">Ta bort loggan?</span>
                <button type="button" onClick={remove} disabled={!!busy} className="flex items-center gap-1.5 px-3 py-2 font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-60 cursor-pointer">
                  {busy === 'remove' && <Loader2 className="w-4 h-4 animate-spin" />} Ta bort
                </button>
                <button type="button" onClick={() => setConfirmRemove(false)} disabled={!!busy} className="px-3 py-2 text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer">Avbryt</button>
              </span>
            )}
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-slate-400">
        {isAdmin
          ? 'Visas uppe i baren för alla i företaget. PNG eller SVG med genomskinlig bakgrund blir finast. Tomma kanter klipps bort automatiskt.'
          : 'Visas uppe i baren för alla i företaget. Bara admins kan byta loggan.'}
      </p>
      {feedback && (
        <div className={`mt-3 flex items-center gap-2 text-xs px-3 py-2 rounded-lg ${feedback.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
          {feedback.ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <XCircle className="w-3.5 h-3.5 shrink-0" />}
          {feedback.msg}
        </div>
      )}
    </div>
  );
}
