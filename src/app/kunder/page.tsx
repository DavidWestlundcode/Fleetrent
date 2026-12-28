import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import PublicHeader from '@/components/public/PublicHeader';
import PublicFooter from '@/components/public/PublicFooter';
import Breadcrumbs from '@/components/public/Breadcrumbs';
import { CUSTOMER_CASES } from '@/lib/customer-cases';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  path: '/kunder',
  title: 'Kundcase – så använder företag FleetOS',
  description: 'Läs hur WTS Machinery Solutions sköter sin maskinuthyrning i FleetOS och hur rivningsföretaget Strandcon håller koll på sina verktyg med QR-etiketter.',
});

export default function KunderPage() {
  return (
    <div className="min-h-screen bg-white">
      <PublicHeader />

      <div className="pt-32 pb-24 px-6">
        <div className="max-w-5xl mx-auto">
          <Breadcrumbs crumbs={[{ name: 'Kunder', path: '/kunder' }]} className="mb-8" />

          {/* Header */}
          <div className="text-center mb-16">
            <p className="text-[12px] font-semibold text-blue-600 uppercase tracking-widest mb-3">Kunder</p>
            <h1 className="text-[36px] sm:text-[48px] font-bold text-slate-900 tracking-tight leading-tight mb-4">
              Så använder företag FleetOS
            </h1>
            <p className="text-[17px] text-slate-500 max-w-lg mx-auto leading-relaxed">
              Maskinuthyrare och entreprenörer som använder FleetOS, för uthyrningen eller för att hålla koll på de egna verktygen.
            </p>
          </div>

          {/* Case grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {CUSTOMER_CASES.map((c) => (
              <Link
                key={c.slug}
                href={`/kunder/${c.slug}`}
                className="group bg-white border border-slate-200 rounded-2xl p-6 hover:border-blue-200 hover:shadow-md transition-all duration-200"
              >
                <div className="flex items-center justify-center h-12 mb-5">
                  <img src={c.logo} alt={c.name} className="max-h-8 max-w-[160px] object-contain" />
                </div>
                <p className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider mb-1.5">{c.industry}</p>
                <h2 className="text-[16px] font-bold text-slate-900 mb-2">{c.name}</h2>
                <p className="text-[13px] text-slate-500 leading-relaxed mb-4">{c.summary}</p>
                <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-blue-600 group-hover:gap-2.5 transition-all">
                  Läs mer <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            ))}
          </div>

          {/* CTA */}
          <div className="mt-20 text-center">
            <p className="text-slate-500 text-[14px] mb-6">Vill ni se hur FleetOS kan fungera hos er?</p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/kom-igang" className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-colors text-[14px]">
                Boka demo <ArrowRight className="w-4 h-4" />
              </Link>
              <a href="mailto:david@fleetos.se,elias@fleetos.se" className="flex items-center gap-2 px-6 py-3 border border-slate-200 hover:border-slate-300 text-slate-700 font-medium rounded-xl transition-colors text-[14px]">
                Kontakta oss
              </a>
            </div>
          </div>

        </div>
      </div>
      <PublicFooter />
    </div>
  );
}
