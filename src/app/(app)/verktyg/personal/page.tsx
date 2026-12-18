'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Car, ChevronLeft, KeyRound, Link2, Loader2, Mail, Pencil, Plus, Search, Trash2, UserRound } from 'lucide-react';
import Header from '@/components/layout/Header';
import { useCanManage, useVerktyg } from '@/lib/verktyg/store';
import type { PersonUsage } from '@/lib/verktyg/store';
import { formatQty, telHref } from '@/lib/verktyg/format';
import type { Person } from '@/lib/verktyg/types';
import {
  Avatar, Card, ErrorText, Field, Flash, GhostButton, Modal, PrimaryButton, inputCls, useLookups,
} from '@/components/verktyg/ui';
import { EmptyRegister, ToolTable } from '@/components/verktyg/tables';
import { ToolDrawer } from '@/components/verktyg/ToolDrawer';
import { EventRow } from '@/components/verktyg/events';

const ROLE_LABEL: Record<string, string> = {
  tekniker: 'Tekniker',
  forrad: 'Förråd',
  admin: 'Admin',
  saljare: 'Säljare',
  verkstad: 'Verkstad',
};

const ROLE_HELP: Record<string, string> = {
  tekniker: 'Hanterar sina egna verktyg, i mobilen eller på datorn: tar ut, tar över, lämnar över, lämnar tillbaka och rapporterar skador.',
  forrad: 'Allt en tekniker kan, plus registrerar åt andra vid förrådsdisken, service, saknade verktyg, registret, servicebilar och lagersaldon.',
  admin: 'Allt ovan, plus inloggningar och roller.',
};

export default function PersonalPage() {
  return (
    <Suspense fallback={null}>
      <Personal />
    </Suspense>
  );
}

function useIsAdmin() {
  return useVerktyg((s) => s.role === 'admin' || s.superAdmin);
}

function Personal() {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get('person');
  const { people, tools, locations, accountRoles } = useVerktyg();
  const manage = useCanManage();
  const lk = useLookups();
  const [editing, setEditing] = useState<Person | 'new' | null>(null);
  const [toolId, setToolId] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const person = id ? lk.person.get(id) : null;

  const outBy = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of tools) if ((t.status === 'ute' || t.status === 'saknas') && t.holderId) m.set(t.holderId, (m.get(t.holderId) ?? 0) + 1);
    return m;
  }, [tools]);
  const carOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const l of locations) if (l.kind === 'bil' && l.active && l.driverId) m.set(l.driverId, l.name);
    return m;
  }, [locations]);

  const needle = q.trim().toLowerCase();
  const match = (p: Person) => !needle || `${p.name} ${p.title} ${p.phone} ${p.email}`.toLowerCase().includes(needle);
  const active = people.filter((p) => p.active && match(p)).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
  const inactive = people.filter((p) => !p.active && match(p)).sort((a, b) => a.name.localeCompare(b.name, 'sv'));
  const withLogin = people.filter((p) => p.active && p.userId).length;

  return (
    <>
      <Header
        title={person ? person.name : 'Personal'}
        subtitle={person ? person.title || 'Personal' : `${people.filter((p) => p.active).length} personer · ${withLogin} med inloggning`}
        actions={manage ? (
          person ? (
            <button onClick={() => setEditing(person)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[12.5px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer">
              <Pencil className="w-3.5 h-3.5" /> Redigera
            </button>
          ) : (
            <button onClick={() => setEditing('new')} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[12.5px] font-semibold hover:bg-blue-700 whitespace-nowrap cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Ny person
            </button>
          )
        ) : undefined}
      />
      <main className="flex-1 overflow-y-auto bg-slate-50/60">
        <div className="p-3 sm:p-6 space-y-6">
          {person ? (
            <PersonDetail person={person} onBack={() => router.push('/verktyg/personal')} onTool={setToolId} />
          ) : people.length === 0 ? (
            <EmptyRegister
              title="Ingen personal upplagd än"
              text="Alla med inloggning i FleetOS syns här automatiskt. Lägg också upp dem som tar ut verktyg utan egen inloggning, så kan förrådet registrera åt dem."
              action={manage ? <PrimaryButton onClick={() => setEditing('new')}><Plus className="w-4 h-4" /> Ny person</PrimaryButton> : undefined}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="relative w-full max-w-sm">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sök namn, telefon…" className={`${inputCls} pl-9`} aria-label="Sök personal" />
                </div>
                <p className="flex items-center gap-1.5 text-[12.5px] text-slate-500">
                  <KeyRound className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden />
                  Alla med inloggning i FleetOS finns med här automatiskt.
                </p>
              </div>
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                        <th className="px-5 py-3 font-semibold">Namn</th>
                        <th className="px-3 py-3 font-semibold">Telefon</th>
                        <th className="px-3 py-3 font-semibold">Har ute</th>
                        <th className="px-3 py-3 font-semibold">Servicebil</th>
                        <th className="px-3 py-3 font-semibold">Inloggning</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {active.map((p) => (
                        <tr key={p.id} onClick={() => router.push(`/verktyg/personal?person=${p.id}`)} className="hover:bg-slate-50/80 cursor-pointer">
                          <td className="px-5 py-3">
                            <span className="flex items-center gap-2.5">
                              <Avatar person={p} size="w-8 h-8 text-[11px]" />
                              <span className="min-w-0">
                                <span className="block font-semibold text-slate-900">{p.name}</span>
                                {p.title && <span className="block text-[11.5px] text-slate-400">{p.title}</span>}
                              </span>
                            </span>
                          </td>
                          <td className="px-3 py-3 text-slate-600 whitespace-nowrap">
                            {p.phone ? <a href={telHref(p.phone)} onClick={(e) => e.stopPropagation()} className="hover:text-blue-600">{p.phone}</a> : <span className="text-slate-300">–</span>}
                          </td>
                          <td className="px-3 py-3 tabular-nums">{outBy.get(p.id) ? <span className="font-semibold text-slate-900">{outBy.get(p.id)} st</span> : <span className="text-slate-300">–</span>}</td>
                          <td className="px-3 py-3 text-slate-600 whitespace-nowrap">
                            {carOf.get(p.id) ? <span className="inline-flex items-center gap-1.5"><Car className="w-3.5 h-3.5 text-teal-600" /> {carOf.get(p.id)}</span> : <span className="text-slate-300">–</span>}
                          </td>
                          <td className="px-3 py-3"><LoginBadge person={p} role={p.userId ? accountRoles[p.userId] : undefined} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {active.length === 0 && <p className="p-8 text-center text-[13px] text-slate-400">Ingen matchar sökningen.</p>}
              </Card>
              {inactive.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">Inaktiverade</p>
                  <div className="flex flex-wrap gap-2">
                    {inactive.map((p) => (
                      <button key={p.id} onClick={() => router.push(`/verktyg/personal?person=${p.id}`)} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white pl-1 pr-3 py-1 text-[12.5px] text-slate-500 hover:text-slate-900 cursor-pointer">
                        <Avatar person={p} size="w-6 h-6 text-[10px]" /> {p.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>
      {editing && (
        <PersonForm
          person={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onDeleted={() => { setEditing(null); router.push('/verktyg/personal'); }}
        />
      )}
      {toolId && <ToolDrawer toolId={toolId} onClose={() => setToolId(null)} />}
    </>
  );
}

function LoginBadge({ person, role }: { person: Person; role?: string }) {
  if (!person.userId) return <span className="text-[12px] text-slate-400">Ingen</span>;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 text-blue-700 px-2 py-0.5 text-[11.5px] font-semibold">
      <KeyRound className="w-3 h-3" aria-hidden /> {ROLE_LABEL[role ?? ''] ?? 'Konto'}
    </span>
  );
}

function PersonDetail({ person, onBack, onTool }: { person: Person; onBack: () => void; onTool: (id: string) => void }) {
  const { tools, locations, events, movements, consumables, accountRoles } = useVerktyg();
  const mine = tools.filter((t) => (t.status === 'ute' || t.status === 'saknas') && t.holderId === person.id);
  const cars = locations.filter((l) => l.kind === 'bil' && l.active && l.driverId === person.id);
  const inCar = tools.filter((t) => t.status === 'inne' && cars.some((c) => c.id === t.locationId));
  const recent = events.filter((e) => e.personId === person.id || e.fromPersonId === person.id || e.byPersonId === person.id).slice(0, 15);
  const used = new Map<string, number>();
  for (const m of movements) if (m.type === 'uttag' && m.personId === person.id) used.set(m.consumableId, (used.get(m.consumableId) ?? 0) - m.delta);
  const cById = new Map(consumables.map((c) => [c.id, c]));

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="inline-flex items-center gap-1 text-[13px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer">
        <ChevronLeft className="w-4 h-4" /> All personal
      </button>
      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar person={person} size="w-12 h-12 text-[15px]" />
          <div className="flex-1 min-w-0">
            <h2 className="text-[18px] font-bold text-slate-900">{person.name}{!person.active && <span className="ml-2 text-[12px] font-medium text-slate-400">inaktiverad</span>}</h2>
            <p className="text-[13px] text-slate-500 mt-0.5">
              {[person.title, person.phone, person.email].filter(Boolean).join(' · ') || 'Inga kontaktuppgifter'}
            </p>
          </div>
          <LoginBadge person={person} role={person.userId ? accountRoles[person.userId] : undefined} />
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
          <p className="text-[14px] font-semibold text-slate-900">Har ute just nu</p>
          <span className="text-[12px] text-slate-500">{mine.length} st</span>
        </div>
        <ToolTable tools={mine} onTool={onTool} showDays empty="Inga verktyg ute." />
      </Card>

      {cars.map((car) => (
        <Card key={car.id}>
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
            <p className="flex items-center gap-2 text-[14px] font-semibold text-slate-900"><Car className="w-4 h-4 text-teal-600" /> {car.name}{car.regNumber ? ` · ${car.regNumber}` : ''}</p>
            <span className="text-[12px] text-slate-500">{inCar.filter((t) => t.locationId === car.id).length} st i bilen</span>
          </div>
          <ToolTable tools={inCar.filter((t) => t.locationId === car.id)} onTool={onTool} empty="Bilen är tom." />
        </Card>
      ))}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <div className="px-5 py-3.5 border-b border-slate-100"><p className="text-[14px] font-semibold text-slate-900">Senaste händelser</p></div>
          {recent.length === 0 ? (
            <p className="p-8 text-center text-[13px] text-slate-400">Inget registrerat än.</p>
          ) : (
            <ul className="divide-y divide-slate-50">{recent.map((e) => <EventRow key={e.id} e={e} onTool={onTool} compact />)}</ul>
          )}
        </Card>
        <Card>
          <div className="px-5 py-3.5 border-b border-slate-100"><p className="text-[14px] font-semibold text-slate-900">Hämtad förbrukning</p></div>
          {used.size === 0 ? (
            <p className="p-8 text-center text-[13px] text-slate-400">Ingen förbrukning registrerad.</p>
          ) : (
            <ul className="divide-y divide-slate-50">
              {Array.from(used.entries()).map(([cid, qty]) => (
                <li key={cid} className="flex justify-between px-5 py-2.5 text-[13px]">
                  <span className="text-slate-700">{cById.get(cid)?.name ?? 'Borttagen artikel'}</span>
                  <span className="font-semibold tabular-nums">{formatQty(qty)} {cById.get(cid)?.unit ?? ''}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type LoginReply = { userId: string; role?: string; grantedExisting?: boolean; emailSent?: boolean; link?: string | null };

/** Creates (or grants) a login for a person on the server and puts it in the store. */
async function createLogin(person: Person, email: string, role: string): Promise<{ ok: true; reply: LoginReply } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/verktyg/inloggning', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ personId: person.id, email, role }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: json.error || 'Något gick fel.' };
    useVerktyg.setState((s) => ({
      people: s.people.map((p) => (p.id === person.id ? { ...p, userId: json.userId, email: p.email || email.trim().toLowerCase() } : p)),
      accounts: { ...s.accounts, [json.userId]: s.accounts[json.userId] ?? person.name },
      accountRoles: { ...s.accountRoles, [json.userId]: json.role ?? role },
    }));
    return { ok: true, reply: json as LoginReply };
  } catch {
    return { ok: false, error: 'Ingen kontakt med servern. Försök igen.' };
  }
}

function loginMessage(reply: LoginReply, email: string) {
  if (reply.grantedExisting) return 'Kontot fanns redan i FleetOS. Det har nu kopplats till personen och fått åtkomst till ert register.';
  return reply.emailSent
    ? `Inloggning skapad. Ett mejl med länk för att välja lösenord har skickats till ${email.trim()}.`
    : 'Inloggning skapad, men mejlet kunde inte skickas. Skicka länken nedan till personen.';
}

function PasswordLink({ link }: { link: string }) {
  return (
    <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
      <p className="text-[11.5px] text-slate-500 mb-1">Länk för att välja lösenord:</p>
      <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className={`${inputCls} text-[11.5px] font-mono`} aria-label="Inloggningslänk" />
    </div>
  );
}

function RoleSelect({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} className={inputCls}>
      <option value="tekniker">Tekniker</option>
      <option value="forrad">Förråd</option>
      <option value="admin">Admin</option>
    </select>
  );
}

function PersonForm({ person, onClose, onDeleted }: { person?: Person; onClose: () => void; onDeleted: () => void }) {
  const { savePerson, people, tools, locations } = useVerktyg();
  const [removing, setRemoving] = useState(false);
  const isAdmin = useIsAdmin();
  const [name, setName] = useState(person?.name ?? '');
  const [title, setTitle] = useState(person?.title ?? '');
  const [phone, setPhone] = useState(person?.phone ?? '');
  const [email, setEmail] = useState(person?.email ?? '');
  const [active, setActive] = useState(person?.active ?? true);
  // A new person is saved before the login is made. If the login fails, trying again
  // updates the same person instead of adding a second one.
  const [savedId, setSavedId] = useState(person?.id);
  const [login, setLogin] = useState(false);
  const [role, setRole] = useState('tekniker');
  const [done, setDone] = useState<{ message: string; link: string | null } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const offerLogin = !person && isAdmin;
  const wantsLogin = offerLogin && login;
  const dup = name.trim() && people.some((p) => p.id !== savedId && p.active && p.name.toLowerCase() === name.trim().toLowerCase());
  const holding = person ? tools.filter((t) => (t.status === 'ute' || t.status === 'saknas') && t.holderId === person.id).length : 0;
  const drives = person ? locations.filter((l) => l.kind === 'bil' && l.active && l.driverId === person.id) : [];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError('Skriv personens namn.'); return; }
    if (wantsLogin && !EMAIL_RE.test(email.trim())) { setError('Skriv en e-postadress. Den används för inloggningen.'); return; }
    if (person?.active && !active) {
      if (holding > 0) { setError(`${person.name} har ${holding} verktyg ute. Lämna tillbaka eller lämna över dem först.`); return; }
      if (drives.length > 0) { setError(`${person.name} kör ${drives.map((d) => d.name).join(', ')}. Byt förare på bilen först.`); return; }
    }
    setBusy(true);
    setError('');
    const res = await savePerson({ id: savedId, name, title, phone, email, active });
    if (!res.ok) { setBusy(false); setError(res.error); return; }
    setSavedId(res.data.id);
    if (wantsLogin && !res.data.userId) {
      const made = await createLogin(res.data, email, role);
      setBusy(false);
      if (!made.ok) { setError(`${res.data.name} är upplagd, men inloggningen kunde inte skapas: ${made.error}`); return; }
      setDone({ message: loginMessage(made.reply, email), link: made.reply.emailSent ? null : made.reply.link ?? null });
      return;
    }
    setBusy(false);
    onClose();
  };

  if (removing && person) {
    return <RemovePerson person={person} holding={holding} drives={drives.length} onBack={() => setRemoving(false)} onClose={onClose} onDeleted={onDeleted} />;
  }

  if (done) {
    return (
      <Modal title={`${name.trim()} är upplagd`} onClose={onClose}>
        <div className="space-y-3">
          <Flash>{done.message}</Flash>
          {done.link && <PasswordLink link={done.link} />}
          <PrimaryButton type="button" onClick={onClose}>Klar</PrimaryButton>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={person ? `Redigera ${person.name}` : 'Ny person'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Namn *" className="col-span-2 sm:col-span-1"><input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="Förnamn Efternamn" maxLength={120} autoFocus={!person} /></Field>
          <Field label="Titel" className="col-span-2 sm:col-span-1"><input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} placeholder="Tekniker" maxLength={80} /></Field>
          <Field label="Telefon" className="col-span-2 sm:col-span-1"><input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} placeholder="070-123 45 67" maxLength={40} inputMode="tel" /></Field>
          <Field label={wantsLogin ? 'E-post *' : 'E-post'} className="col-span-2 sm:col-span-1"><input value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="namn@foretag.se" maxLength={160} type="email" /></Field>
        </div>
        {offerLogin && (
          <div className="rounded-xl border border-slate-200 p-3 space-y-3">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input type="checkbox" checked={login} onChange={(e) => setLogin(e.target.checked)} className="w-4 h-4 mt-0.5" />
              <span className="text-[13px] text-slate-700">
                <span className="flex items-center gap-1.5 font-semibold text-slate-900"><KeyRound className="w-3.5 h-3.5 text-blue-600" aria-hidden /> Ge inloggning</span>
                <span className="block text-[12px] text-slate-500 mt-0.5">Personen får ett mejl med en länk för att välja lösenord och kan sedan scanna verktygen själv i mobilen.</span>
              </span>
            </label>
            {login && (
              <Field label="Roll" hint={ROLE_HELP[role]}>
                <RoleSelect value={role} onChange={setRole} />
              </Field>
            )}
          </div>
        )}
        {person && (
          <label className="flex items-center gap-2 text-[13px] text-slate-700">
            <input type="checkbox" checked={!active} onChange={(e) => setActive(!e.target.checked)} className="w-4 h-4" /> Inaktiverad (slutat, syns inte i listorna vid uttag)
          </label>
        )}
        {dup && <p className="text-[12px] text-amber-700">Det finns redan en person som heter {name.trim()}.</p>}
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2 pt-1">
          <PrimaryButton type="submit" disabled={busy}>
            {busy ? 'Sparar…' : person ? 'Spara' : wantsLogin ? 'Lägg till och skicka mejl' : 'Lägg till'}
          </PrimaryButton>
          <GhostButton type="button" onClick={onClose}>Avbryt</GhostButton>
          {person && (
            <button type="button" onClick={() => setRemoving(true)} disabled={busy} className="ml-auto flex items-center gap-1.5 px-3 py-2 rounded-lg text-[13px] font-medium text-red-600 hover:bg-red-50 disabled:opacity-60 cursor-pointer">
              <Trash2 className="w-4 h-4" /> Ta bort
            </button>
          )}
        </div>
      </form>
      {person && person.active && (
        <div className="mt-5 pt-5 border-t border-slate-100">
          {isAdmin ? <LoginSection person={person} /> : (
            <p className="text-[12.5px] text-slate-500">Inloggningar hanteras av en admin.</p>
          )}
        </div>
      )}
    </Modal>
  );
}

/**
 * Delete a person who has never been used. A person with history or a login is
 * deactivated instead, so no name disappears from the history.
 */
function RemovePerson({ person, holding, drives, onBack, onClose, onDeleted }: {
  person: Person; holding: number; drives: number; onBack: () => void; onClose: () => void; onDeleted: () => void;
}) {
  const { personUsage, deletePerson, savePerson } = useVerktyg();
  const [usage, setUsage] = useState<PersonUsage | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const first = person.name.split(' ')[0];
  const hasLogin = !!person.userId;
  const used = !!usage && (usage.events > 0 || usage.movements > 0 || usage.tools > 0 || usage.cars > 0);
  const blocked = hasLogin || used;
  const canDeactivate = person.active && holding === 0 && drives === 0;

  useEffect(() => {
    if (hasLogin) return;
    let live = true;
    personUsage(person.id).then((res) => {
      if (!live) return;
      if (res.ok) setUsage(res.data);
      else setError(res.error);
    });
    return () => { live = false; };
  }, [person.id, hasLogin, personUsage]);

  const close = () => { if (!busy) onClose(); };

  const remove = async () => {
    setBusy(true); setError('');
    const res = await deletePerson(person.id);
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    onDeleted();
  };

  const deactivate = async () => {
    setBusy(true); setError('');
    const res = await savePerson({ id: person.id, active: false });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    onClose();
  };

  const instead = !person.active
    ? `${first} är redan inaktiverad och syns inte vid uttag. Historiken finns kvar.`
    : holding > 0
      ? `${first} har ${holding} verktyg ute. Lämna tillbaka eller lämna över dem först, sedan kan du inaktivera.`
      : drives > 0
        ? `${first} kör en servicebil. Byt förare på bilen först, sedan kan du inaktivera.`
        : 'Inaktivera i stället. Då syns personen inte längre vid uttag, men historiken finns kvar.';

  return (
    <Modal title={`Ta bort ${person.name}?`} onClose={close}>
      <div className="space-y-4 text-[13.5px] text-slate-600">
        {hasLogin ? (
          <p>{person.name} har en inloggning och kan inte tas bort här. Ska kontot tas bort helt, kontakta FleetOS.</p>
        ) : !usage && !error ? (
          <p className="flex items-center gap-2 text-slate-500"><Loader2 className="w-4 h-4 animate-spin" /> Kontrollerar om {first} har använts i registret…</p>
        ) : usage && !used ? (
          <p>{person.name} har aldrig använts i registret och tas bort helt. Det går inte att ångra.</p>
        ) : usage ? (
          <p>
            {person.name} kan inte tas bort, eftersom {first} finns med i registret:{' '}
            {[
              usage.events ? `${usage.events} ${usage.events === 1 ? 'händelse' : 'händelser'}` : '',
              usage.movements ? `${usage.movements} uttag av förbrukning` : '',
              usage.tools ? `står på ${usage.tools} verktyg` : '',
              usage.cars ? `förare för ${usage.cars} ${usage.cars === 1 ? 'servicebil' : 'servicebilar'}` : '',
            ].filter(Boolean).join(', ')}.
          </p>
        ) : null}
        {blocked && <p>{instead}</p>}
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          {usage && !blocked && (
            <button type="button" onClick={remove} disabled={busy} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 text-white text-[13px] font-semibold hover:bg-red-700 disabled:opacity-60 cursor-pointer">
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} Ta bort personen
            </button>
          )}
          {blocked && canDeactivate && (
            <PrimaryButton type="button" onClick={deactivate} disabled={busy}>{busy ? 'Sparar…' : 'Inaktivera i stället'}</PrimaryButton>
          )}
          <GhostButton type="button" onClick={onBack} disabled={busy}>Tillbaka</GhostButton>
        </div>
      </div>
    </Modal>
  );
}

/** Admin-only: create, link, re-send and change role for a person's login. */
function LoginSection({ person }: { person: Person }) {
  const { people, accounts, accountRoles, userId: me, savePerson } = useVerktyg();
  const [mode, setMode] = useState<'idle' | 'create' | 'link'>('idle');
  const [email, setEmail] = useState(person.email);
  const [role, setRole] = useState('tekniker');
  const [linkTo, setLinkTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');
  const [link, setLink] = useState<string | null>(null);

  const linkedIds = new Set(people.filter((p) => p.userId).map((p) => p.userId));
  const free = Object.entries(accounts).filter(([id]) => !linkedIds.has(id)).sort((a, b) => a[1].localeCompare(b[1], 'sv'));

  const call = async (method: 'POST' | 'PATCH', body: Record<string, unknown>) => {
    setBusy(true); setError(''); setFlash(''); setLink(null);
    try {
      const res = await fetch('/api/verktyg/inloggning', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { setError(json.error || 'Något gick fel.'); return null; }
      return json;
    } catch {
      setError('Ingen kontakt med servern. Försök igen.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const create = async () => {
    setBusy(true); setError(''); setFlash(''); setLink(null);
    const made = await createLogin(person, email, role);
    setBusy(false);
    if (!made.ok) { setError(made.error); return; }
    setMode('idle');
    setFlash(loginMessage(made.reply, email));
    if (!made.reply.grantedExisting && !made.reply.emailSent) setLink(made.reply.link ?? null);
  };

  const resend = async () => {
    const json = await call('POST', { personId: person.id, resend: true });
    if (!json) return;
    setFlash(json.emailSent ? 'En ny inloggningslänk har skickats.' : 'Mejlet kunde inte skickas. Skicka länken nedan till personen.');
    if (!json.emailSent) setLink(json.link);
  };

  const changeRole = async (next: string) => {
    if (!person.userId) return;
    const json = await call('PATCH', { userId: person.userId, role: next });
    if (!json) return;
    useVerktyg.setState((s) => ({ accountRoles: { ...s.accountRoles, [person.userId as string]: next } }));
    setFlash(`Rollen är nu ${ROLE_LABEL[next]}.`);
  };

  const linkExisting = async () => {
    if (!linkTo) return;
    setBusy(true); setError('');
    const res = await savePerson({ id: person.id, userId: linkTo });
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    setMode('idle');
    setFlash('Kontot är kopplat. Personen ser nu sina verktyg och sin bil i mobilen.');
  };

  const currentRole = person.userId ? accountRoles[person.userId] ?? '' : '';

  return (
    <div className="space-y-3">
      <p className="flex items-center gap-2 text-[13.5px] font-semibold text-slate-900"><KeyRound className="w-4 h-4 text-blue-600" /> Inloggning</p>
      <Flash>{flash}</Flash>
      {link && <PasswordLink link={link} />}
      {person.userId ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-[13px] text-slate-700">
            <UserRound className="w-4 h-4 text-slate-400" /> Kopplad till kontot <span className="font-semibold">{accounts[person.userId] ?? 'okänt konto'}</span>
          </div>
          {person.userId === me ? (
            <p className="text-[12px] text-slate-500">Det här är ditt eget konto. Din egen roll ändras av en annan admin.</p>
          ) : (
            <Field label="Roll" hint={ROLE_HELP[currentRole]}>
              <select value={ROLE_HELP[currentRole] ? currentRole : ''} onChange={(e) => changeRole(e.target.value)} disabled={busy} className={inputCls}>
                {!ROLE_HELP[currentRole] && <option value="">{ROLE_LABEL[currentRole] ?? 'Välj roll'}</option>}
                <option value="tekniker">Tekniker</option>
                <option value="forrad">Förråd</option>
                <option value="admin">Admin</option>
              </select>
            </Field>
          )}
          <div className="flex flex-wrap gap-2">
            <GhostButton type="button" onClick={resend} disabled={busy}><Mail className="w-4 h-4" /> Skicka ny inloggningslänk</GhostButton>
          </div>
        </div>
      ) : mode === 'create' ? (
        <div className="space-y-3">
          <Field label="E-post för inloggning *">
            <input value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} type="email" placeholder="namn@foretag.se" autoFocus />
          </Field>
          <Field label="Roll" hint={ROLE_HELP[role]}>
            <RoleSelect value={role} onChange={setRole} />
          </Field>
          <div className="flex gap-2">
            <PrimaryButton type="button" onClick={create} disabled={busy || !email.trim()}>{busy ? 'Skapar…' : 'Skapa och skicka mejl'}</PrimaryButton>
            <GhostButton type="button" onClick={() => setMode('idle')}>Avbryt</GhostButton>
          </div>
        </div>
      ) : mode === 'link' ? (
        <div className="space-y-3">
          <Field label="Konto i FleetOS" hint="Konton som redan har åtkomst till ert register men inte är kopplade till någon person.">
            <select value={linkTo} onChange={(e) => setLinkTo(e.target.value)} className={inputCls}>
              <option value="">Välj konto…</option>
              {free.map(([id, n]) => <option key={id} value={id}>{n}{id === me ? ' (du)' : ''}</option>)}
            </select>
          </Field>
          <div className="flex gap-2">
            <PrimaryButton type="button" onClick={linkExisting} disabled={busy || !linkTo}>Koppla</PrimaryButton>
            <GhostButton type="button" onClick={() => setMode('idle')}>Avbryt</GhostButton>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-[12.5px] text-slate-500">Utan inloggning kan förrådet fortfarande registrera uttag åt {person.name.split(' ')[0]}. Med inloggning kan hen scanna verktygen själv i mobilen.</p>
          <div className="flex flex-wrap gap-2">
            <PrimaryButton type="button" onClick={() => setMode('create')}><KeyRound className="w-4 h-4" /> Skapa inloggning</PrimaryButton>
            {free.length > 0 && <GhostButton type="button" onClick={() => setMode('link')}><Link2 className="w-4 h-4" /> Koppla befintligt konto</GhostButton>}
          </div>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
