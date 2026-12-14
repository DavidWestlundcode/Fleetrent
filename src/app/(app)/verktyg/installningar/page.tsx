import { redirect } from 'next/navigation';

// The tool register's settings now live on the shared settings page, next to the company
// details, users and integrations. Kept so old links and bookmarks still work.
export default function InstallningarPage() {
  redirect('/settings?tab=verktyg');
}
