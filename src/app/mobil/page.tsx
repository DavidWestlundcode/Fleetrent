'use client';

import { Suspense } from 'react';
import { MobileHome } from '@/components/verktyg/mobile/Home';

// MobileHome reads ?skanna (useSearchParams), which needs a Suspense boundary.
export default function MobilPage() {
  return (
    <Suspense fallback={null}>
      <MobileHome />
    </Suspense>
  );
}
