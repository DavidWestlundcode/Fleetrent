import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { createPublicClient } from '@/lib/supabase/public';
import s from '@/app/_home/home.module.css';

export default async function LatestEventsSection() {
  const supabase = createPublicClient();
  const { data: events } = await supabase
    .from('landing_events')
    .select('id, title, category, event_date, image_url')
    .eq('is_published', true)
    .order('event_date', { ascending: false })
    .limit(3);

  if (!events || events.length === 0) return null;

  return (
    <section aria-labelledby="events-heading" className={s.news}>
      <div className={s.wrap}>
        <div>
          <h2 id="events-heading" className={s.heading}>Senaste nytt från FleetOS</h2>
          <Link href="/handelser">Alla händelser <ArrowRight size={18} aria-hidden /></Link>
        </div>
        <ul>
          {events.map(event => (
            <li key={event.id}>
              <Link href={`/handelser/${event.id}`}>
                <span>
                  <time dateTime={event.event_date}>
                    {new Date(event.event_date).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </time>
                  {event.category}
                </span>
                <h3>{event.title}</h3>
                {event.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element -- external Supabase storage URL
                  <img src={event.image_url} alt="" loading="lazy" decoding="async" width={128} height={72} />
                )}
                <ArrowRight size={20} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
