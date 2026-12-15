import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Link from 'next/link';
import PublicLayout from '@/components/layout/PublicLayout';

export const metadata: Metadata = pageMetadata({
  path: '/press',
  title: 'Press och mediakontakt',
  description: 'Presskontakt och fakta om FleetOS, uthyrningssystemet för maskinuthyrare som utvecklas av DSE ENTERPRISE AB.',
});

export const revalidate = 86400;

export default function PressPage() {
  return (
    <PublicLayout title="Press" breadcrumbs={[{ name: 'Press', path: '/press' }]}>
      <p className="text-lg text-slate-500 mb-8">
        För pressförfrågningar, intervjuer eller mediamaterial, kontakta oss via e-post.
      </p>
      <div className="not-prose space-y-4">
        <div className="p-5 bg-slate-50 rounded-xl border border-slate-200">
          <p className="text-sm font-semibold text-slate-900 mb-1">Presskontakt</p>
          <p className="text-sm text-slate-500">
            <a href="mailto:david@fleetos.se,elias@fleetos.se" className="text-blue-600 hover:underline">david@fleetos.se & elias@fleetos.se</a>
          </p>
        </div>
        <div className="p-5 bg-slate-50 rounded-xl border border-slate-200">
          <p className="text-sm font-semibold text-slate-900 mb-2">Om FleetOS</p>
          <p className="text-sm text-slate-500 leading-relaxed">
            FleetOS är ett svenskt uthyrningssystem för företag som hyr ut maskiner, truckar och liftar, utvecklat av DSE ENTERPRISE AB. Systemet samlar maskinflotta, ordrar, kunder, avtal och fakturaunderlag på ett ställe.
          </p>
        </div>
        <div className="p-5 bg-slate-50 rounded-xl border border-slate-200">
          <p className="text-sm font-semibold text-slate-900 mb-3">Fakta</p>
          <dl className="grid grid-cols-1 sm:grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="font-medium text-slate-700">Företag</dt>
            <dd className="text-slate-500">DSE ENTERPRISE AB, org.nr 559510-0248</dd>
            <dt className="font-medium text-slate-700">Grundare</dt>
            <dd className="text-slate-500">David Vestlund och Elias Morberg</dd>
            <dt className="font-medium text-slate-700">Lansering</dt>
            <dd className="text-slate-500">Februari 2026</dd>
            <dt className="font-medium text-slate-700">Marknad</dt>
            <dd className="text-slate-500">Sverige</dd>
            <dt className="font-medium text-slate-700">Mer information</dt>
            <dd className="text-slate-500">
              <Link href="/om-oss" className="text-blue-600 hover:underline">Om oss</Link>
              {' · '}
              <Link href="/kunder/wts-machinery-solutions" className="text-blue-600 hover:underline">Kundcase</Link>
              {' · '}
              <Link href="/handelser" className="text-blue-600 hover:underline">Händelser</Link>
            </dd>
          </dl>
        </div>
      </div>
    </PublicLayout>
  );
}
