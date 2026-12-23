'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { RotateCw, WifiOff } from 'lucide-react';
import { useStore } from '@/store';
import { TopLoadingBar } from '@/components/ui/TopLoadingBar';

// Loading normally takes a second or two. After this long, say so and offer a way out.
const SLOW_AFTER_MS = 12000;

export function AppInitializer() {
  const { initialize, refreshData, loading, initialized, loadError } = useStore();
  const pathname = usePathname();
  const isFirstPath = useRef(true);

  useEffect(() => {
    initialize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Baseline freshness for plain in-app navigation, under whatever the realtime feed already
  // caught — skips the very first path (initialize() just handled that).
  useEffect(() => {
    if (isFirstPath.current) { isFirstPath.current = false; return; }
    refreshData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  if (initialized && !loading) return <TopLoadingBar />;

  return (
    <>
      <TopLoadingBar />
      <div className={`fixed inset-0 ${loadError ? 'bg-[#0B1120]' : 'bg-[#0B1120]/95'} z-50 flex items-center justify-center px-6`}>
        {loadError ? <LoadFailed onRetry={initialize} /> : <Loading />}
      </div>
    </>
  );
}

function Loading() {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="flex flex-col items-center gap-4 text-center" role="status">
      <div className="w-9 h-9 border-[3px] border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
      <p className="text-sm text-slate-400 font-medium tracking-wide">Laddar FleetOS…</p>
      {slow && (
        <>
          <p className="text-sm text-slate-400 max-w-xs leading-relaxed">Det tar längre tid än vanligt. Vi försöker fortfarande.</p>
          <RetryButton onClick={() => window.location.reload()}>Ladda om sidan</RetryButton>
        </>
      )}
    </div>
  );
}

function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 text-center" role="alert">
      <WifiOff className="w-9 h-9 text-slate-400" />
      <div>
        <p className="text-base text-white font-semibold">Det gick inte att hämta dina uppgifter</p>
        <p className="mt-1.5 text-sm text-slate-400 max-w-xs leading-relaxed">
          Vi fick inget svar från servern. Inget har gått förlorat. Kontrollera uppkopplingen och försök igen.
        </p>
      </div>
      <RetryButton onClick={onRetry}>Försök igen</RetryButton>
    </div>
  );
}

function RetryButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-colors cursor-pointer"
    >
      <RotateCw className="w-4 h-4" />
      {children}
    </button>
  );
}
