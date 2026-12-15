import type { Metadata } from 'next';
import Link from 'next/link';
import { createPublicClient } from '@/lib/supabase/public';
import PublicLayout from '@/components/layout/PublicLayout';
import { pageMetadata } from '@/lib/seo';

export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  path: '/handelser',
  title: 'Senaste händelserna',
  description: 'Nyheter och händelser från FleetOS: nya kunder, nya funktioner och milstolpar i uthyrningssystemet för maskinuthyrare, truckuthyrare och liftuthyrare.',
});

export default async function HandelserPage() {
  const supabase = createPublicClient();
  const { data: events } = await supabase
    .from('landing_events')
    .select('id, title, description, category, event_date, image_url')
    .eq('is_published', true)
    .order('event_date', { ascending: false });

  return (
    <PublicLayout title="Senaste händelserna" breadcrumbs={[{ name: 'Händelser', path: '/handelser' }]}>
      <p className="text-lg text-slate-500 mb-10">Nyheter, milstolpar och uppdateringar från FleetOS.</p>
      <div className="not-prose space-y-6">
        {(events ?? []).map((event) => {
          const date = new Date(event.event_date).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long', year: 'numeric' });
          return (
          // Mobile: the date sits above the title, so the row fits 390 px (it overflowed by 34 px).
          <Link key={event.id} href={`/handelser/${event.id}`} className="flex gap-6 group">
            <div className="hidden sm:block shrink-0 w-28 text-right">
              <p className="text-xs text-slate-400 mt-1">{date}</p>
            </div>
            <div className="flex-1 min-w-0 border-l border-slate-200 pl-4 sm:pl-6 pb-6 flex gap-4">
              <div className="flex-1 min-w-0">
                <p className="sm:hidden text-xs text-slate-400 mb-1">{date}</p>
                <div className="flex items-center gap-2 flex-wrap mb-1.5">
                  <h2 className="text-base font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">{event.title}</h2>
                  {event.category && (
                    <span className="text-[11px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full font-medium">{event.category}</span>
                  )}
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{event.description}</p>
              </div>
              {event.image_url && (
                <img src={event.image_url} alt="" loading="lazy" decoding="async" className="w-20 h-14 sm:w-24 sm:h-16 rounded-lg object-cover border border-slate-200 shrink-0" />
              )}
            </div>
          </Link>
          );
        })}
        {(!events || events.length === 0) && (
          <p className="text-slate-400">Inga händelser publicerade ännu.</p>
        )}
      </div>
    </PublicLayout>
  );
}
