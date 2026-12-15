import Image from 'next/image';
import type { Metadata } from 'next';
import Link from 'next/link';
import JsonLd from '@/components/public/JsonLd';
import { aboutPageJsonLd, organizationJsonLd, pageMetadata } from '@/lib/seo';
import PublicLayout from '@/components/layout/PublicLayout';

export const revalidate = 86400;

const TITLE = 'Om oss – företaget bakom FleetOS';

export const metadata: Metadata = pageMetadata({
  path: '/om-oss',
  title: TITLE,
  description: 'FleetOS utvecklas av DSE ENTERPRISE AB (org.nr 559510-0248), ett svenskt teknikbolag som bygger uthyrningssystem för maskiner, truckar och liftar.',
});

export default function OmOssPage() {
  return (
    <PublicLayout title="Om oss" breadcrumbs={[{ name: 'Om oss', path: '/om-oss' }]}>
      <JsonLd data={[organizationJsonLd(), aboutPageJsonLd({ name: TITLE })]} />
      <p className="text-lg text-slate-500 mb-8">
        FleetOS är en produkt från DSE ENTERPRISE AB — ett svenskt teknikbolag med fokus på smarta verktyg för maskinuthyrningsbranschen.
      </p>
      <p className="mb-6">
        Vi grundades med målet att modernisera en bransch där pappersblanketter och kalkylblad fortfarande är norm. Vår plattform ger maskinuthyrare full kontroll över sin flotta — från bokning och avtal till fakturaunderlag och servicehistorik — i ett och samma system.
      </p>
      <div className="not-prose flex items-center justify-center gap-10 sm:gap-16 my-12">
        <div className="flex flex-col items-center gap-3">
          <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden border border-slate-200 shadow-sm bg-slate-100">
            <Image src="/david-profilbild.jpg" alt="David Vestlund" width={128} height={128} className="w-full h-full object-cover" />
          </div>
          <p className="text-sm font-semibold text-slate-900">David Vestlund</p>
        </div>
        <div className="flex flex-col items-center gap-3">
          <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden border border-slate-200 shadow-sm bg-slate-100">
            <Image src="/elias-profilbild.jpg" alt="Elias Morberg" width={128} height={128} className="w-full h-full object-cover" />
          </div>
          <p className="text-sm font-semibold text-slate-900">Elias Morberg</p>
        </div>
      </div>

      <h2>Varför vi startade FleetOS</h2>
      <p className="mb-6">
        Idén till FleetOS föddes inte i maskinuthyrningsbranschen, utan i truckbranschen. Det var där David Vestlund, en av grundarna, först stötte på problemet: hyror och hyressystem som byggde på lösa Excel-ark, pappersblanketter och manuell uppföljning — system som var krångliga, lätta att göra fel i och nästan omöjliga att få en samlad överblick av.
      </p>
      <p className="mb-6">
        Tanken som föddes där var enkel: <em>&quot;Det här kan man göra bättre.&quot;</em> Den idén blev startskottet för FleetOS — tillsammans med medgrundare Elias Morberg har vi sedan byggt vidare på den för att skapa ett system som faktiskt är anpassat för hur maskinuthyrning fungerar i verkligheten, inte tvärtom.
      </p>

      <h2>Vad vi står för</h2>
      <p className="mb-6">
        Maskinuthyrning är en bransch som kräver precision — rätt maskin, rätt kund, rätt tidpunkt. Vi har byggt FleetOS för att göra den precisionen tillgänglig utan att det kräver timmar av administration.
      </p>
      <p className="mb-6">
        Genom att automatisera det som är rutinmässigt frigör vi tid för det som faktiskt skapar värde: kundrelationer, underhåll och tillväxt. Det är utgångspunkten för allt vi bygger.
      </p>

      <div className="not-prose mt-2 mb-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { title: 'Byggt för branschen', desc: 'FleetOS är utformat specifikt för maskinuthyrning — inte en generisk plattform som anpassats i efterhand.' },
          { title: 'Automatiserade flöden', desc: 'Order, signerat avtal och fakturaunderlag hänger ihop, så samma uppgifter behöver bara skrivas in en gång.' },
          { title: 'Enkel att använda', desc: 'Ett gränssnitt som personalen faktiskt vill använda, utan lång inlärningstid eller konsulthjälp.' },
        ].map(({ title, desc }) => (
          <div key={title} className="p-5 bg-blue-50 border border-blue-100 rounded-xl">
            <p className="text-sm font-semibold text-blue-900 mb-1">{title}</p>
            <p className="text-sm text-blue-700 leading-relaxed">{desc}</p>
          </div>
        ))}
      </div>

      <div className="not-prose mt-10 p-6 bg-slate-50 rounded-xl border border-slate-200">
        <p className="text-sm font-semibold text-slate-900 mb-1">DSE ENTERPRISE AB</p>
        <p className="text-sm text-slate-500">Sverige</p>
        <p className="text-sm text-slate-500">Org.nr: 559510-0248</p>
        <p className="text-sm text-slate-500 mt-3">
          Frågor?{' '}
          <a href="mailto:david@fleetos.se,elias@fleetos.se" className="text-blue-600 hover:underline">david@fleetos.se & elias@fleetos.se</a>
          {' '}eller via <Link href="/kontakt" className="text-blue-600 hover:underline">kontaktsidan</Link>.
        </p>
        <p className="text-sm text-slate-500 mt-3">
          Se hur FleetOS används i praktiken i <Link href="/kunder/wts-machinery-solutions" className="text-blue-600 hover:underline">kundcaset med WTS Machinery Solutions</Link>, eller <Link href="/kom-igang" className="text-blue-600 hover:underline">boka en demo</Link>.
        </p>
      </div>
    </PublicLayout>
  );
}
