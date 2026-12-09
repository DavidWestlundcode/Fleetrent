'use client';

import { Suspense } from 'react';
import { MobileHome } from '../_components/Mobile';

// MobileHome reads ?skanna (useSearchParams), which needs a Suspense boundary on a static page.
export default function MobilPage() {
  return (
    <Suspense fallback={null}>
      <MobileHome />
    </Suspense>
  );
}
