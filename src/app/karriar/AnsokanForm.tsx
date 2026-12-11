'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { User, Mail, Phone, Link2, Paperclip, X, CheckCircle2 } from 'lucide-react';

const MAX_CV_BYTES = 4 * 1024 * 1024;
const CV_EXTS = ['pdf', 'doc', 'docx'];
const INPUT = 'w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500';

export default function AnsokanForm({ role }: { role: string }) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cv, setCv] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const pickCv = (file: File | undefined) => {
    setError('');
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!CV_EXTS.includes(ext)) return setError('CV:t måste vara en PDF- eller Word-fil.');
    if (file.size > MAX_CV_BYTES) return setError('CV:t får vara högst 4 MB.');
    setCv(file);
  };

  const clearCv = () => {
    setCv(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const data = new FormData(e.currentTarget);
    data.set('role', role);
    data.delete('cv');
    if (cv) data.set('cv', cv);
    try {
      const res = await fetch('/api/ansokan', { method: 'POST', body: data });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Något gick fel. Försök igen.');
      setSentTo(String(data.get('name') ?? '').split(' ')[0]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Något gick fel. Försök igen.');
    } finally {
      setLoading(false);
    }
  };

  if (sentTo !== null) {
    return (
      <div className="text-center py-8" role="status">
        <div className="w-14 h-14 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-7 h-7 text-emerald-600" />
        </div>
        <p className="text-xl font-bold text-slate-900 mb-1">Tack{sentTo ? `, ${sentTo}` : ''}!</p>
        <p className="text-slate-500">Vi har fått din ansökan och hör av oss till dig.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Honeypot for bots: hidden from people and from screen readers. */}
      <div aria-hidden="true" className="hidden">
        <label>Webbplats <input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>

      <div>
        <label htmlFor="ans-name" className="block text-sm font-medium text-slate-700 mb-1.5">Namn *</label>
        <div className="relative">
          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden />
          <input id="ans-name" name="name" type="text" required maxLength={120} autoComplete="name" className={INPUT} placeholder="För- och efternamn" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="ans-email" className="block text-sm font-medium text-slate-700 mb-1.5">E-post *</label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden />
            <input id="ans-email" name="email" type="email" required maxLength={200} autoComplete="email" className={INPUT} placeholder="namn@exempel.se" />
          </div>
        </div>
        <div>
          <label htmlFor="ans-phone" className="block text-sm font-medium text-slate-700 mb-1.5">Telefon *</label>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden />
            <input id="ans-phone" name="phone" type="tel" required maxLength={30} autoComplete="tel" className={INPUT} placeholder="070-000 00 00" />
          </div>
        </div>
      </div>

      <div>
        <label htmlFor="ans-linkedin" className="block text-sm font-medium text-slate-700 mb-1.5">
          LinkedIn <span className="font-normal text-slate-400">(valfritt)</span>
        </label>
        <div className="relative">
          <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden />
          <input id="ans-linkedin" name="linkedin" type="url" maxLength={300} className={INPUT} placeholder="https://www.linkedin.com/in/…" />
        </div>
      </div>

      <div>
        <label htmlFor="ans-message" className="block text-sm font-medium text-slate-700 mb-1.5">Berätta kort om dig själv *</label>
        <textarea
          id="ans-message"
          name="message"
          required
          rows={5}
          maxLength={4000}
          className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
          placeholder="Vad har du gjort tidigare, och varför vill du boka möten åt oss?"
        />
      </div>

      <div>
        <span className="block text-sm font-medium text-slate-700 mb-1.5">
          CV <span className="font-normal text-slate-400">(valfritt, PDF eller Word, max 4 MB)</span>
        </span>
        <input
          ref={fileRef}
          id="ans-cv"
          name="cv"
          type="file"
          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          onChange={(e) => pickCv(e.target.files?.[0])}
        />
        {cv ? (
          <div className="flex items-center gap-3 px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm">
            <Paperclip className="w-4 h-4 text-slate-400 shrink-0" aria-hidden />
            <span className="truncate text-slate-700">{cv.name}</span>
            <button type="button" onClick={clearCv} aria-label="Ta bort CV" className="ml-auto p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <label
            htmlFor="ans-cv"
            className="flex items-center justify-center gap-2 px-3 py-4 bg-white border border-dashed border-slate-300 rounded-xl text-sm text-slate-500 hover:border-blue-400 hover:text-blue-600 transition-colors cursor-pointer"
          >
            <Paperclip className="w-4 h-4" aria-hidden />
            Bifoga CV
          </label>
        )}
      </div>

      {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl" role="alert">{error}</div>}

      <button
        type="submit"
        disabled={loading}
        className="w-full py-3.5 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 active:scale-[0.98] transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
      >
        {loading ? 'Skickar…' : 'Skicka ansökan'}
      </button>

      <p className="text-[13px] text-slate-500">
        Vi använder dina uppgifter bara för den här rekryteringen. Läs mer i vår{' '}
        <Link href="/integritetspolicy" className="text-blue-600 hover:underline">integritetspolicy</Link>.
      </p>
    </form>
  );
}
