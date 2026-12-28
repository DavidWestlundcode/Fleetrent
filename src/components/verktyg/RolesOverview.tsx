'use client';

import { Fragment, useState } from 'react';
import { Check, Minus, RotateCcw } from 'lucide-react';
import {
  FORRAD_DEFAULTS, PERMISSIONS, PERMISSION_KEYS, ROLE_LABEL, TOOL_ROLES, may,
  type ForradRules, type Permission,
} from '@/lib/verktyg/roles';
import { useVerktyg } from '@/lib/verktyg/store';

/**
 * What each FleetOS Verktyg role may do. An admin turns things on and off for Förråd right in the
 * table; everyone else sees what applies. Shown under Inställningar → Användare.
 */
export function RolesOverview({ myRole, canEdit }: { myRole: string | null; canEdit: boolean }) {
  const forrad = useVerktyg((s) => s.forrad);
  const ready = useVerktyg((s) => s.status === 'ready');
  const [saving, setSaving] = useState<Permission | 'reset' | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const changed = PERMISSION_KEYS.some((k) => forrad[k] !== FORRAD_DEFAULTS[k]);

  const save = async (what: Permission | 'reset', body: Record<string, unknown>, done: string) => {
    setSaving(what);
    setMessage(null);
    try {
      const res = await fetch('/api/verktyg/behorigheter', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setMessage({ ok: false, text: data.error || 'Kunde inte spara. Försök igen.' }); return; }
      useVerktyg.setState({ forrad: data.forrad as ForradRules });
      setMessage({ ok: true, text: done });
    } catch {
      setMessage({ ok: false, text: 'Ingen kontakt med servern. Försök igen.' });
    } finally {
      setSaving(null);
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
      <div className="p-4 sm:p-6 pb-4 sm:pb-4">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <h2 className="font-semibold text-slate-900">Roller och behörigheter</h2>
          {canEdit && changed && (
            <button
              type="button"
              onClick={() => save('reset', { reset: true }, 'Förrådet har standardbehörigheterna igen.')}
              disabled={saving !== null}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-blue-700 hover:underline cursor-pointer disabled:opacity-60"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden /> Återställ förrådet till standard
            </button>
          )}
        </div>
        <p className="mt-1 text-sm text-slate-500">
          {canEdit
            ? 'Välj med reglagen vad förrådet får göra hos er. Det gäller alla med rollen Förråd. Rollen byter du på varje person i listan ovanför.'
            : 'Rollen avgör vad en person får göra i verktygsregistret. En admin bestämmer vad förrådet får göra.'}
        </p>
        <div aria-live="polite">
          {message && <p className={`mt-2 text-[13px] font-medium ${message.ok ? 'text-emerald-700' : 'text-red-600'}`}>{message.text}</p>}
        </div>
      </div>
      <table className="w-full table-fixed text-[13px]">
        <colgroup>
          <col />
          {TOOL_ROLES.map((r) => <col key={r} className="w-[62px] sm:w-[104px]" />)}
        </colgroup>
        <thead>
          <tr className="border-y border-slate-100 align-top">
            <th scope="col" className="px-4 sm:px-6 py-2.5 text-left font-medium text-slate-500">Behörighet</th>
            {TOOL_ROLES.map((r) => (
              <th key={r} scope="col" className={`px-1 py-2.5 text-center text-[12px] sm:text-[13px] font-semibold text-slate-900 ${r === myRole ? 'bg-blue-50/70' : ''}`}>
                {ROLE_LABEL[r]}
                {r === myRole && <span className="block text-[11px] font-medium text-blue-700">Din roll</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PERMISSIONS.map(({ group, rows }) => (
            <Fragment key={group}>
              <tr>
                <th scope="colgroup" colSpan={TOOL_ROLES.length + 1} className="px-4 sm:px-6 py-2 bg-slate-50 text-left text-[12px] font-semibold text-slate-600">{group}</th>
              </tr>
              {rows.map((row) => {
                const f = row.forrad;
                const cell = (r: string) => `px-1 py-2.5 text-center ${r === myRole ? 'bg-blue-50/70' : ''}`;
                const missing = typeof f === 'object' && f.needs && !forrad[f.needs];
                return (
                  <tr key={row.text} className="border-t border-slate-100">
                    <th scope="row" className="px-4 sm:px-6 py-2.5 text-left font-normal text-slate-700">
                      {row.text}
                      {typeof f === 'object' && f.limit && <span className="block text-[12px] text-slate-500">Förråd: {f.limit.toLowerCase()}{missing && canEdit ? '. Kräver att förrådet får ändra personal' : ''}</span>}
                    </th>
                    <td className={cell('tekniker')}><Mark value={row.tekniker} /></td>
                    <td className={cell('forrad')}>
                      {typeof f !== 'object' ? <Mark value={f} /> : canEdit ? (
                        <Switch
                          on={may('forrad', false, forrad, f.key)}
                          label={`Förråd: ${row.text}`}
                          busy={saving === f.key}
                          disabled={!ready || saving !== null || !!missing}
                          onChange={(on) => save(f.key, { changes: { [f.key]: on } }, `Sparat. ${on ? 'Förrådet får nu' : 'Förrådet får inte längre'}: ${row.text.charAt(0).toLowerCase()}${row.text.slice(1)}.`)}
                        />
                      ) : <Mark value={may('forrad', false, forrad, f.key)} />}
                    </td>
                    <td className={cell('admin')}><Mark value /></td>
                  </tr>
                );
              })}
            </Fragment>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Switch({ on, label, busy, disabled, onChange }: { on: boolean; label: string; busy: boolean; disabled: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      aria-busy={busy}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`relative inline-flex w-10 h-6 rounded-full align-middle transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-default ${on ? 'bg-emerald-600' : 'bg-slate-300'} ${busy ? 'opacity-60' : ''}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none ${on ? 'translate-x-4' : ''}`} />
    </button>
  );
}

function Mark({ value }: { value: boolean }) {
  return value
    ? <><Check className="w-4 h-4 mx-auto text-emerald-600" aria-hidden /><span className="sr-only">Ja</span></>
    : <><Minus className="w-4 h-4 mx-auto text-slate-300" aria-hidden /><span className="sr-only">Nej</span></>;
}
