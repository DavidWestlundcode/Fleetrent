'use client';

import { VerktygDemoProvider, useMounted } from './store';

export function DemoRoot({ children }: { children: React.ReactNode }) {
  const mounted = useMounted();
  return (
    <VerktygDemoProvider>
      {mounted ? children : (
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="w-6 h-6 rounded-full border-2 border-slate-300 border-t-blue-600 animate-spin" aria-label="Laddar" />
        </div>
      )}
    </VerktygDemoProvider>
  );
}
