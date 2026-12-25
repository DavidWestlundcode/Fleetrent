import Image from 'next/image';
import { ArrowRight, Check } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import PageLink from '@/components/public/PageLink';

/*
 * Building blocks shared by the landing page and the larger marketing pages (/funktioner).
 * Design rules (from the taste/redesign skills in .agents/skills):
 * - FleetOS blue for actions, ice blue for text on navy, jade only for "done" states.
 * - Radius scale: containers 20px (rounded-[1.25rem]), inner frames 14px, buttons 12px.
 * - Product visuals are real screenshots of /demo (example data), never div mockups.
 * - No em dashes, no eyebrow labels, no gradient text.
 */

export const sectionHeadingBase = 'text-[32px] sm:text-[42px] font-semibold tracking-[-0.03em] leading-[1.08] text-balance';
export const sectionHeading = `${sectionHeadingBase} text-slate-950`;
export const sectionHeadingDark = `${sectionHeadingBase} text-white`;
export const sectionLead = 'mt-5 text-[16.5px] text-slate-500 leading-relaxed max-w-[60ch] text-pretty';
export const sectionLeadDark = 'mt-5 text-[16.5px] text-ice leading-relaxed max-w-[60ch] text-pretty';

/** Nested "double bezel" frame for product screenshots. */
export function Screenshot({
  src, alt, width, height, priority = false, sizes, className = '', imgClassName = '',
}: {
  src: string; alt: string; width: number; height: number; priority?: boolean; sizes: string; className?: string; imgClassName?: string;
}) {
  return (
    // w-full + min-h-0: inside a flex column, an aspect-ratio box otherwise takes its height
    // from the image and widens past the card to keep the ratio.
    <div className={`w-full min-h-0 rounded-[1.25rem] bg-slate-900/[0.04] ring-1 ring-slate-900/[0.06] p-1.5 ${className}`}>
      <div className="h-full rounded-[14px] overflow-hidden bg-white ring-1 ring-slate-900/[0.08] shadow-[0_24px_48px_-28px_rgba(15,23,42,0.35)]">
        <Image
          src={src}
          alt={alt}
          width={width}
          height={height}
          sizes={sizes}
          priority={priority}
          quality={90}
          className={`w-full h-full object-cover object-left-top ${imgClassName}`}
        />
      </div>
    </div>
  );
}

type LinkProps = Omit<React.ComponentProps<'a'>, 'href' | 'className'>;

export function PrimaryCta({ href = '/kom-igang', children, ...rest }: LinkProps & { href?: string }) {
  return (
    <PageLink
      {...rest}
      href={href}
      className="group inline-flex items-center gap-3 pl-5 pr-2 py-2 rounded-xl text-[15px] font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-[background-color,transform] duration-150 ease-out-strong active:scale-[0.97]"
    >
      {children}
      <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/15 transition-transform duration-200 ease-out-strong group-hover:translate-x-0.5">
        <ArrowRight className="w-4 h-4" strokeWidth={2} />
      </span>
    </PageLink>
  );
}

export function TextLink({ href, children, className = '', dark = false, ...rest }: LinkProps & { href: string; className?: string; dark?: boolean }) {
  return (
    <PageLink {...rest} href={href} className={`group inline-flex items-center gap-1.5 text-[14.5px] font-semibold ${dark ? 'text-white' : 'text-slate-900'} ${className}`}>
      {children}
      <ArrowRight className={`w-4 h-4 transition-transform duration-200 ease-out-strong group-hover:translate-x-0.5 ${dark ? 'text-slate-500 group-hover:text-white' : 'text-slate-400 group-hover:text-slate-900'}`} strokeWidth={1.75} />
    </PageLink>
  );
}

/** Arrow label inside a card that is itself a link (a nested <a> would be invalid). */
export function CardArrow({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-slate-900 ${className}`}>
      {children}
      <ArrowRight className="w-4 h-4 text-slate-400 transition-transform duration-200 ease-out-strong group-hover:translate-x-0.5 group-hover:text-slate-900" strokeWidth={1.75} />
    </span>
  );
}

/** Two systems and the direction data moves between them (decorative; text says the same). */
export function FlowDiagram({ from, to }: { from: string; to: string }) {
  const node = (label: string) => (
    <span className="inline-flex items-center gap-1.5 shrink-0 rounded-[10px] bg-white ring-1 ring-slate-900/[0.08] px-3 py-1.5 text-[13px] font-semibold text-slate-900">
      {label === 'FleetOS' && <Logo size={14} decorative />}
      {label}
    </span>
  );
  return (
    <div aria-hidden="true" className="flex items-center gap-3">
      {node(from)}
      <span className="relative flex-1 h-[2px] rounded-full bg-slate-200 overflow-hidden">
        <span className="flow-pulse absolute inset-y-0 left-0 w-[30%] rounded-full bg-gradient-to-r from-jade/0 via-jade to-jade/0" />
      </span>
      <ArrowRight className="w-4 h-4 -ml-2 text-slate-300 shrink-0" strokeWidth={2} />
      {node(to)}
    </div>
  );
}

export const EVENT_TONES = { jade: 'bg-jade text-ink', blue: 'bg-blue-500 text-white', amber: 'bg-amber-400 text-ink' } as const;
export type EventTone = keyof typeof EVENT_TONES;
export type EventIcon = React.ComponentType<{ className?: string; strokeWidth?: number }>;

/** A notification-style card for an example event from the demo data (decorative). */
export function EventCard({ icon: Icon, tone, title, meta, className = '' }: {
  icon: EventIcon; tone: EventTone; title: string; meta: string; className?: string;
}) {
  return (
    <div aria-hidden="true" className={`flex items-center gap-3 rounded-2xl ring-1 ring-white/10 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.75)] pl-2.5 pr-4 py-2.5 ${className}`}>
      <span className={`flex items-center justify-center w-8 h-8 rounded-xl shrink-0 ${EVENT_TONES[tone]}`}>
        <Icon className="w-4 h-4" strokeWidth={2.25} />
      </span>
      <span className="leading-tight">
        <span className="block whitespace-nowrap text-[12.5px] sm:text-[13px] font-semibold text-white">{title}</span>
        <span className="block whitespace-nowrap mt-0.5 text-[11px] sm:text-[11.5px] text-slate-400">{meta}</span>
      </span>
    </div>
  );
}

/** Jade "done" mark: an ink check on a jade dot, legible on light and dark grounds. */
export function JadeCheck() {
  return (
    <span className="mt-[1px] flex items-center justify-center w-[18px] h-[18px] rounded-full bg-jade shrink-0">
      <Check className="w-3 h-3 text-ink" strokeWidth={3} />
    </span>
  );
}
