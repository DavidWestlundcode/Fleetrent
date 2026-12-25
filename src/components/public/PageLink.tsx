import Link from 'next/link';

/** next/link, but a plain <a> for links within the page: native scrolling that works before hydration. */
export default function PageLink({ href, ...props }: React.ComponentProps<'a'> & { href: string }) {
  return href.startsWith('#') ? <a href={href} {...props} /> : <Link href={href} {...props} />;
}
