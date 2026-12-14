'use client';

import { MessageSquareText } from 'lucide-react';
import { useVerktyg } from '@/lib/verktyg/store';
import { formatDateTime, timeAgo } from '@/lib/verktyg/format';
import { EventIcon, describeEvent, useLookups } from './ui';
import { PhotoStrip } from './photos';
import type { ToolEvent } from '@/lib/verktyg/types';

/** The note and photos attached to an event, shown under its description. */
export function EventExtras({ e }: { e: ToolEvent }) {
  if (!e.note && e.photos.length === 0) return null;
  return (
    <>
      {e.note && (
        <p className="mt-1.5 flex gap-1.5 rounded-lg bg-amber-50/70 border border-amber-100 px-2.5 py-1.5 text-[12.5px] text-slate-700 leading-snug whitespace-pre-line">
          <MessageSquareText className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-600" aria-hidden />
          <span className="min-w-0 break-words">{e.note}</span>
        </p>
      )}
      <PhotoStrip paths={e.photos} />
    </>
  );
}

export function EventRow({ e, onTool, compact = false }: { e: ToolEvent; onTool?: (id: string) => void; compact?: boolean }) {
  const lk = useLookups();
  const now = useVerktyg((s) => s.now);
  const d = describeEvent(e, lk);
  const isNew = now - e.ts < 90_000;
  const body = (
    <>
      <EventIcon type={e.type} />
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-slate-600 leading-snug">{d.title}</span>
        <span className="block text-[11.5px] text-slate-400 mt-0.5">{d.meta}</span>
        {!compact && <EventExtras e={e} />}
        {compact && (e.note || e.photos.length > 0) && (
          <span className="block text-[11.5px] text-amber-700 mt-0.5 truncate">
            {e.photos.length > 0 ? `${e.photos.length} bild${e.photos.length > 1 ? 'er' : ''}` : ''}
            {e.photos.length > 0 && e.note ? ' · ' : ''}
            {e.note ? `”${e.note}”` : ''}
          </span>
        )}
      </span>
      <span className="flex flex-col items-end gap-1 shrink-0">
        <span className="text-[11px] text-slate-400 whitespace-nowrap" title={formatDateTime(e.ts)}>{timeAgo(e.ts, Math.max(now, e.ts))}</span>
        {isNew && <span className="px-1.5 py-px rounded bg-blue-600 text-white text-[10px] font-bold">NY</span>}
      </span>
    </>
  );
  const cls = `w-full flex items-start gap-3 text-left transition-colors ${compact ? 'px-5 py-3' : 'px-4 py-3'} ${isNew ? 'bg-blue-50/70' : ''}`;
  return (
    <li>
      {onTool ? (
        <div role="button" tabIndex={0} onClick={() => onTool(e.toolId)} onKeyDown={(k) => k.key === 'Enter' && onTool(e.toolId)} className={`${cls} cursor-pointer hover:bg-slate-50`}>
          {body}
        </div>
      ) : <div className={cls}>{body}</div>}
    </li>
  );
}

/** A tool's own history: timeline with notes and photos. */
export function ToolHistory({ events }: { events: ToolEvent[] }) {
  const lk = useLookups();
  if (events.length === 0) return <p className="text-[13px] text-slate-500">Ingen historik ännu.</p>;
  return (
    <ol className="relative space-y-4 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-px before:bg-slate-100">
      {events.map((e) => {
        const d = describeEvent(e, lk, false);
        return (
          <li key={e.id} className="relative flex gap-3">
            <EventIcon type={e.type} />
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-[13px] text-slate-700 leading-snug">{d.title}</p>
              <p className="text-[11.5px] text-slate-400 mt-0.5">{formatDateTime(e.ts)} · {d.meta}</p>
              <EventExtras e={e} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** The latest note on a tool, shown to the next person who handles it. */
export function latestNote(events: ToolEvent[], toolId: string): ToolEvent | null {
  for (const e of events) if (e.toolId === toolId && e.note && e.type !== 'skada') return e;
  return null;
}
