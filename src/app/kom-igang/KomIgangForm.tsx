'use client';
import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { User, Building2, Mail, Phone, MessageSquare, CheckCircle2, ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { getLeadSource } from '@/lib/attribution';
import { trackLeadConversion } from '@/lib/marketing';

type Interest = 'demo' | 'testperiod';
const INTERESTS: { value: Interest; label: string }[] = [
  { value: 'demo', label: 'Boka demo' },
  { value: 'testperiod', label: 'Starta testperiod' },
];

// /kom-igang?intresse=testperiod (the "Starta gratis testperiod" button on /priser) preselects
// the trial; /kom-igang?produkt=verktyg (from /verktygshantering) asks about tools instead of a
// rental fleet. Read after hydration so the page itself stays static.
const noopSubscribe = () => () => {};
const readUrlInterest = () => new URLSearchParams(window.location.search).get('intresse');
const readUrlProduct = () => new URLSearchParams(window.location.search).get('produkt');

const SIZE_OPTIONS = {
  uthyrning: {
    label: 'Antal maskiner i flottan',
    options: [
      ['1-10', '1–10 maskiner'], ['11-25', '11–25 maskiner'], ['26-50', '26–50 maskiner'],
      ['51-100', '51–100 maskiner'], ['100+', '100+ maskiner'],
    ],
  },
  verktyg: {
    label: 'Antal verktyg och maskiner',
    options: [
      ['1-50', '1–50 st'], ['51-100', '51–100 st'], ['101-250', '101–250 st'],
      ['251-500', '251–500 st'], ['500+', '500+ st'],
    ],
  },
} as const;

export default function KomIgangForm() {
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', company: '', email: '', phone: '', machines: '', message: '' });
  const urlInterest = useSyncExternalStore(noopSubscribe, readUrlInterest, () => null);
  const product = useSyncExternalStore(noopSubscribe, readUrlProduct, () => null) === 'verktyg' ? 'verktyg' : 'uthyrning';
  const [picked, setPicked] = useState<Interest | null>(null);
  // The trial offer is for the rental product; tool tracking starts with a demo.
  const interest: Interest = product === 'verktyg' ? 'demo' : picked ?? (urlInterest === 'testperiod' ? 'testperiod' : 'demo');
  const size = SIZE_OPTIONS[product];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, interest, product, source: getLeadSource() }),
      });
      if (!res.ok) throw new Error('Kunde inte skicka formuläret.');
      trackLeadConversion(product);
      setSent(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Något gick fel. Försök igen.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="px-6 py-5 flex items-center justify-between max-w-5xl mx-auto w-full">
        <Link href="/" className="flex items-center gap-2.5">
          <Logo size={36} />
          <span className="font-bold text-slate-900 text-xl">FleetOS</span>
        </Link>
        <Link href="/login" className="text-sm text-slate-500 hover:text-slate-700 flex items-center gap-1.5">
          <ArrowLeft className="w-4 h-4" /> Logga in
        </Link>
      </header>

      <div className="flex-1 flex items-center justify-center px-4 py-12">
        {sent ? (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-10 max-w-md w-full text-center">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-emerald-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Tack för ditt intresse!</h2>
            <p className="text-slate-500 mb-8">Vi har tagit emot din förfrågan och återkommer inom 24 timmar.</p>
            <Link href="/" className="inline-flex items-center px-6 py-2.5 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition-colors">
              Tillbaka till startsidan
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 w-full max-w-lg">
            <div className="p-8 border-b border-slate-100">
              <h1 className="text-2xl font-bold text-slate-900 mb-1">Kom igång med FleetOS</h1>
              <p className="text-slate-500 text-sm">Fyll i dina uppgifter så hör vi av oss inom 24 timmar.</p>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-5">
              {product === 'uthyrning' && <fieldset>
                <legend className="block text-sm font-medium text-slate-700 mb-1.5">Vad vill ni?</legend>
                <div className="grid grid-cols-2 gap-2">
                  {INTERESTS.map((o) => (
                    <label
                      key={o.value}
                      className={`flex items-center justify-center text-center leading-snug px-2 py-2.5 text-sm rounded-xl border cursor-pointer transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-500 ${
                        interest === o.value
                          ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="radio" name="interest" value={o.value} className="sr-only"
                        checked={interest === o.value}
                        onChange={() => setPicked(o.value)}
                      />
                      {o.label}
                    </label>
                  ))}
                </div>
              </fieldset>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="kom-name" className="block text-sm font-medium text-slate-700 mb-1.5">Ditt namn *</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input id="kom-name" name="name" autoComplete="name" type="text" required value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full pl-9 pr-3 py-2.5 text-base sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="För- och efternamn" />
                  </div>
                </div>
                <div>
                  <label htmlFor="kom-company" className="block text-sm font-medium text-slate-700 mb-1.5">Företag *</label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input id="kom-company" name="company" autoComplete="organization" type="text" required value={form.company}
                      onChange={(e) => setForm({ ...form, company: e.target.value })}
                      className="w-full pl-9 pr-3 py-2.5 text-base sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Företagsnamn" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="kom-email" className="block text-sm font-medium text-slate-700 mb-1.5">E-post *</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input id="kom-email" name="email" autoComplete="email" type="email" required value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full pl-9 pr-3 py-2.5 text-base sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="namn@foretag.se" />
                  </div>
                </div>
                <div>
                  <label htmlFor="kom-phone" className="block text-sm font-medium text-slate-700 mb-1.5">Telefon *</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input id="kom-phone" name="phone" autoComplete="tel" type="tel" required value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full pl-9 pr-3 py-2.5 text-base sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="070-000 00 00" />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="kom-machines" className="block text-sm font-medium text-slate-700 mb-1.5">{size.label}</label>
                <select id="kom-machines" name="machines" value={form.machines} onChange={(e) => setForm({ ...form, machines: e.target.value })}
                  className="w-full px-3 py-2.5 text-base sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                  <option value="">Välj intervall</option>
                  {size.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>

              <div>
                <label htmlFor="kom-message" className="block text-sm font-medium text-slate-700 mb-1.5">Meddelande</label>
                <div className="relative">
                  <MessageSquare className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <textarea id="kom-message" name="message" value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    rows={3}
                    className="w-full pl-9 pr-3 py-2.5 text-base sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                    placeholder="Berätta kort om er verksamhet och vad ni letar efter..." />
                </div>
              </div>

              {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">{error}</div>}

              <button type="submit" disabled={loading}
                className="w-full py-3.5 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 active:scale-[0.98] transition-all disabled:opacity-60 disabled:cursor-not-allowed">
                {loading ? 'Skickar...' : 'Skicka förfrågan'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
