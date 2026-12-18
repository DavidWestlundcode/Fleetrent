'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRightLeft, Building2, Loader2, Printer, RotateCw } from 'lucide-react';
import { clearProductsCache } from '@/lib/products';

type Org = { id: string; name: string };

export type LookupResult =
  | { status: 'loading' }
  | { status: 'invalid'; activeOrg: Org | null }
  | { status: 'missing'; activeOrg: Org | null }
  | { status: 'in_active_org'; activeOrg: Org | null }
  | { status: 'other_org'; activeOrg: Org | null; machineOrg: Org }
  | { status: 'error' };

/**
 * Shown when a scanned QR label points at a machine the active organization doesn't have. Asks
 * the server why (see /api/machine-lookup), so the workshop gets an explanation and a way out
 * instead of a bare "not found".
 */
export default function MachineNotFound({ id }: { id: string }) {
  const [result, setResult] = useState<LookupResult>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/machine-lookup?id=${encodeURIComponent(id)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: LookupResult) => { if (!cancelled) setResult(data); })
      .catch(() => { if (!cancelled) setResult({ status: 'error' }); });
    return () => { cancelled = true; };
  }, [id, attempt]);

  const retry = () => {
    setResult({ status: 'loading' });
    setAttempt((n) => n + 1);
  };

  const switchTo = async (orgId: string) => {
    setSwitching(true);
    setSwitchError('');
    try {
      const res = await fetch('/api/switch-organization', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ organizationId: orgId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSwitchError(data.error || 'Det gick inte att byta bolag');
        setSwitching(false);
        return;
      }
      // Hard reload on the same QR page: the store initializes once per page load, so only a
      // reload brings in the new org's machines (same mechanism as OrgSwitcher).
      clearProductsCache();
      window.location.reload();
    } catch {
      setSwitchError('Det gick inte att byta bolag');
      setSwitching(false);
    }
  };

  return (
    <MachineNotFoundView
      id={id}
      result={result}
      switching={switching}
      switchError={switchError}
      onSwitch={switchTo}
      onRetry={retry}
      onReload={() => window.location.reload()}
    />
  );
}

export function MachineNotFoundView({
  id,
  result,
  switching = false,
  switchError = '',
  onSwitch,
  onRetry,
  onReload,
}: {
  id: string;
  result: LookupResult;
  switching?: boolean;
  switchError?: string;
  onSwitch?: (orgId: string) => void;
  onRetry?: () => void;
  onReload?: () => void;
}) {
  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        {result.status === 'loading' ? (
          <div className="flex flex-col items-center gap-3 text-slate-400">
            <Loader2 className="w-7 h-7 animate-spin" />
            <p className="text-sm">Söker efter maskinen…</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl p-6">
            <Body result={result} switching={switching} switchError={switchError} onSwitch={onSwitch} onRetry={onRetry} onReload={onReload} />
            <p className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-400">
              Kod på lappen: <span className="font-mono text-slate-500">{id.slice(0, 8) || '–'}</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function Body({
  result,
  switching,
  switchError,
  onSwitch,
  onRetry,
  onReload,
}: {
  result: Exclude<LookupResult, { status: 'loading' }>;
  switching: boolean;
  switchError: string;
  onSwitch?: (orgId: string) => void;
  onRetry?: () => void;
  onReload?: () => void;
}) {
  if (result.status === 'other_org') {
    const activeName = result.activeOrg?.name;
    return (
      <>
        <Heading icon={<Building2 className="w-5 h-5 text-blue-600" />} tone="blue">
          Maskinen tillhör {result.machineOrg.name}
        </Heading>
        <p className="text-sm text-slate-600 leading-relaxed">
          {activeName ? <>Du är inloggad i <strong className="font-semibold text-slate-800">{activeName}</strong>. </> : null}
          Byt bolag för att se maskinen och dess uthyrning.
        </p>
        <button
          type="button"
          onClick={() => onSwitch?.(result.machineOrg.id)}
          disabled={switching}
          className="mt-5 flex items-center justify-center gap-2 w-full py-4 bg-blue-600 text-white font-bold text-base rounded-xl hover:bg-blue-700 active:scale-95 transition-all disabled:opacity-70 disabled:active:scale-100 cursor-pointer"
        >
          {switching ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRightLeft className="w-5 h-5" />}
          {switching ? 'Byter bolag…' : `Byt till ${result.machineOrg.name}`}
        </button>
        {switchError && <p className="mt-3 text-sm text-red-600">{switchError}</p>}
      </>
    );
  }

  if (result.status === 'in_active_org') {
    return (
      <>
        <Heading icon={<RotateCw className="w-5 h-5 text-blue-600" />} tone="blue">
          Maskinen finns, sidan behöver laddas om
        </Heading>
        <p className="text-sm text-slate-600 leading-relaxed">
          Maskinen lades troligen upp efter att sidan öppnades på den här enheten.
        </p>
        <button
          type="button"
          onClick={onReload}
          className="mt-5 flex items-center justify-center gap-2 w-full py-4 bg-blue-600 text-white font-bold text-base rounded-xl hover:bg-blue-700 active:scale-95 transition-all cursor-pointer"
        >
          <RotateCw className="w-5 h-5" />
          Ladda om
        </button>
      </>
    );
  }

  if (result.status === 'error') {
    return (
      <>
        <Heading icon={<AlertTriangle className="w-5 h-5 text-red-600" />} tone="red">
          Maskinen hittades inte
        </Heading>
        <p className="text-sm text-slate-600 leading-relaxed">
          Vi kunde inte kontrollera QR-koden just nu. Kontrollera uppkopplingen och försök igen.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 flex items-center justify-center gap-2 w-full py-3 bg-slate-100 text-slate-800 font-semibold text-sm rounded-xl hover:bg-slate-200 transition-colors cursor-pointer"
        >
          <RotateCw className="w-4 h-4" />
          Försök igen
        </button>
      </>
    );
  }

  // 'missing' or 'invalid': the label itself is wrong, only a new label fixes it.
  const activeName = result.activeOrg?.name;
  return (
    <>
      <Heading icon={<AlertTriangle className="w-5 h-5 text-red-600" />} tone="red">
        {result.status === 'invalid'
          ? 'QR-koden är ogiltig'
          : activeName ? `Maskinen finns inte i ${activeName}` : 'Maskinen hittades inte'}
      </Heading>
      <p className="text-sm text-slate-600 leading-relaxed">
        {result.status === 'invalid'
          ? 'Lappen innehåller ingen giltig maskinkod.'
          : 'Lappen pekar på en maskin som inte finns längre. Maskinen kan ha tagits bort och lagts upp på nytt, eller så skrevs lappen ut från ett annat bolag.'}
      </p>
      <div className="mt-4 bg-slate-50 rounded-xl p-4 flex gap-3">
        <Printer className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
        <p className="text-sm text-slate-700 leading-relaxed">
          <strong className="font-semibold">Så fixar du det:</strong> öppna maskinen i FleetOS, klicka på <em className="not-italic font-medium">QR-kod</em> och skriv ut en ny lapp.
        </p>
      </div>
      <Link
        href="/machines"
        className="mt-5 flex items-center justify-center w-full py-3 bg-slate-100 text-slate-800 font-semibold text-sm rounded-xl hover:bg-slate-200 transition-colors"
      >
        Till maskinlistan
      </Link>
    </>
  );
}

function Heading({ icon, tone, children }: { icon: React.ReactNode; tone: 'red' | 'blue'; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 mb-3">
      <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${tone === 'red' ? 'bg-red-100' : 'bg-blue-100'}`}>
        {icon}
      </div>
      <h1 className="text-lg font-bold text-slate-900 leading-snug pt-1.5">{children}</h1>
    </div>
  );
}
