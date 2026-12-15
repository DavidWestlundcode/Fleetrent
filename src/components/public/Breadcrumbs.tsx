import Link from 'next/link';
import JsonLd from '@/components/public/JsonLd';
import { breadcrumbJsonLd, type Crumb } from '@/lib/seo';

/** Visible breadcrumb trail plus matching BreadcrumbList JSON-LD. "Start" is added in front. */
export default function Breadcrumbs({ crumbs, className = 'mb-5' }: { crumbs: Crumb[]; className?: string }) {
  const trail = [{ name: 'Start', path: '/' }, ...crumbs];
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(trail)} />
      <nav aria-label="Brödsmulor" className={`text-[13px] text-slate-400 ${className}`}>
        <ol className="flex flex-wrap items-center gap-1.5">
          {trail.map((c, i) => (
            <li key={c.path} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden="true">/</span>}
              {i < trail.length - 1
                ? <Link href={c.path} className="hover:text-slate-700 transition-colors">{c.name}</Link>
                : <span aria-current="page" className="text-slate-600">{c.name}</span>}
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}
