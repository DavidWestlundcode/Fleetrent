import { Fragment } from 'react';
import { Check, Minus } from 'lucide-react';
import { PERMISSIONS, ROLE_LABEL, TOOL_ROLES, type Allowed } from '@/lib/verktyg/roles';

/** What each FleetOS Verktyg role may do, as a table. Shown under Inställningar → Användare. */
export function RolesOverview({ myRole, canEdit }: { myRole: string | null; canEdit: boolean }) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
      <div className="p-4 sm:p-6 pb-4 sm:pb-4">
        <h2 className="font-semibold text-slate-900 mb-1">Roller och behörigheter</h2>
        <p className="text-sm text-slate-500">
          Rollen avgör vad en person får göra i verktygsregistret.{' '}
          {canEdit ? 'Du byter roll på en person i listan ovanför.' : 'En admin kan byta roll på en person.'}
        </p>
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
              {rows.map((row) => (
                <tr key={row.text} className="border-t border-slate-100 first:border-t-0">
                  <th scope="row" className="px-4 sm:px-6 py-2.5 text-left font-normal text-slate-700">{row.text}</th>
                  {TOOL_ROLES.map((r) => (
                    <td key={r} className={`px-1 py-2.5 text-center ${r === myRole ? 'bg-blue-50/70' : ''}`}><Mark value={row.allowed[r]} /></td>
                  ))}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Mark({ value }: { value: Allowed }) {
  if (typeof value === 'string') return <span className="text-[12px] font-medium text-emerald-700">{value}</span>;
  return value
    ? <><Check className="w-4 h-4 mx-auto text-emerald-600" aria-hidden /><span className="sr-only">Ja</span></>
    : <><Minus className="w-4 h-4 mx-auto text-slate-300" aria-hidden /><span className="sr-only">Nej</span></>;
}
