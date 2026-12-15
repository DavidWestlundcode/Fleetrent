import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import PublicLayout from '@/components/layout/PublicLayout';
import AnsokanForm from './AnsokanForm';

export const metadata: Metadata = pageMetadata({
  path: '/karriar',
  title: 'Karriär – jobba med FleetOS',
  description: 'Jobba med FleetOS. Vi söker en mötesbokare som bokar demomöten med företag som hyr ut maskiner, truckar och liftar. Ansök direkt på sidan.',
});

export const revalidate = 86400;

export default function KarriarPage() {
  return (
    <PublicLayout title="Karriär" breadcrumbs={[{ name: 'Karriär', path: '/karriar' }]}>
      <p className="text-lg text-slate-500 mb-10">
        Vi är ett litet och fokuserat team som bygger produkter vi är stolta över. Just nu söker vi en mötesbokare.
      </p>

      <div className="not-prose">
        <h2 className="text-[22px] font-bold text-slate-900 tracking-tight mb-4">Lediga tjänster</h2>

        <article className="rounded-2xl border border-slate-200 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-xl font-semibold text-slate-900">Mötesbokare</h3>
              <p className="text-sm text-slate-500 mt-1">Försäljning</p>
            </div>
            <a
              href="#ansok"
              className="inline-flex items-center px-5 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-colors"
            >
              Sök tjänsten
            </a>
          </div>

          <div className="mt-6 space-y-5 text-[15px] text-slate-600 leading-relaxed">
            <p>
              FleetOS är ett uthyrningssystem för företag som hyr ut maskiner, truckar och liftar. Som mötesbokare är du
              deras första kontakt med oss: du ringer och mejlar uthyrningsföretag, berättar kort vad FleetOS gör och
              bokar demomöten med oss.
            </p>
            <div>
              <p className="font-semibold text-slate-900 mb-2">Du passar om du</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>tycker om att prata i telefon och inte ger upp efter ett nej</li>
                <li>är strukturerad och följer upp det du har lovat</li>
                <li>pratar och skriver bra svenska</li>
              </ul>
            </div>
            <p>Omfattning, arbetssätt och ersättning går vi igenom i första samtalet.</p>
          </div>
        </article>

        <section id="ansok" className="mt-8 scroll-mt-28 rounded-2xl bg-slate-50 border border-slate-200 p-6 sm:p-8">
          <h2 className="text-[22px] font-bold text-slate-900 tracking-tight">Ansök som mötesbokare</h2>
          <p className="text-sm text-slate-500 mt-1 mb-6">Det tar ett par minuter. CV är valfritt.</p>
          <AnsokanForm role="Mötesbokare" />
        </section>

        <div className="mt-8 p-6 rounded-xl border border-slate-200">
          <p className="text-sm font-semibold text-slate-900 mb-1">Spontanansökan</p>
          <p className="text-sm text-slate-500">
            Är du utvecklare, designer eller säljare och vill jobba med oss? Skicka ett mail till{' '}
            <a href="mailto:david@fleetos.se,elias@fleetos.se" className="text-blue-600 hover:underline">david@fleetos.se & elias@fleetos.se</a>
            {' '}med en kort beskrivning av dig själv och vad du vill göra.
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
