'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import {
  ScanQrCode, ChevronLeft, ChevronRight, Search, Phone, CircleCheck, PackageOpen, PackageCheck,
  ArrowLeftRight, FolderKanban, Wrench, LogOut, TriangleAlert, X,
} from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { useDemo } from './store';
import { Avatar, ProjectTag, StatusBadge, ToolIcon, EventIcon, describeEvent, shelfTools, toolUrl } from './ui';
import {
  ORG, PEOPLE, PROJECTS, STORE_PERSON_ID, TOOLS, findToolByCode, personById, projectById,
  daysSince, formatDateTime, timeAgo, type Tool,
} from '@/lib/demo-verktyg/data';

const HOME = '/demo/verktyg/mobil';
const first = (id: string | null) => (id ? personById.get(id)?.name.split(' ')[0] ?? '' : '');

/* ── Shell ─────────────────────────────────────────────────────────── */

function Shell({ back, children }: { back?: { href: string; label: string }; children: React.ReactNode }) {
  const { me, setMe } = useDemo();
  const [menu, setMenu] = useState(false);
  return (
    <div className="min-h-dvh bg-slate-100">
      <div className="max-w-md mx-auto min-h-dvh flex flex-col bg-slate-50">
        <header className="sticky top-0 z-20 bg-[#0B1120] text-white h-14 px-4 flex items-center gap-2.5">
          {back ? (
            <Link href={back.href} className="flex items-center gap-1 -ml-1.5 pr-2 py-1.5 text-[14px] font-medium text-slate-200">
              <ChevronLeft className="w-5 h-5" /> {back.label}
            </Link>
          ) : (
            <>
              <Logo size={22} decorative />
              <span className="text-[15px] font-semibold tracking-tight">FleetOS</span>
              <span className="text-[12px] text-slate-400">· {ORG.name}</span>
            </>
          )}
          {me && (
            <div className="ml-auto relative">
              <button onClick={() => setMenu(!menu)} className="rounded-full ring-2 ring-white/10 cursor-pointer" aria-label="Konto">
                <Avatar personId={me} size="w-8 h-8 text-[11px]" />
              </button>
              {menu && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl bg-white text-slate-900 shadow-xl border border-slate-200 overflow-hidden">
                  <p className="px-4 py-3 text-[13px] border-b border-slate-100">
                    <b>{personById.get(me)?.name}</b>
                    <span className="block text-[12px] text-slate-500">{personById.get(me)?.role}</span>
                  </p>
                  <button onClick={() => { setMe(null); setMenu(false); }} className="w-full flex items-center gap-2 px-4 py-3 text-[13.5px] text-left hover:bg-slate-50 cursor-pointer">
                    <LogOut className="w-4 h-4 text-slate-400" /> Byt användare
                  </button>
                </div>
              )}
            </div>
          )}
        </header>
        <main className="flex-1 px-4 py-5">{children}</main>
        <footer className="px-4 pb-6 text-center text-[11px] text-slate-400">Demo med påhittad data · FleetOS Verktyg</footer>
      </div>
    </div>
  );
}

function IdentityPicker() {
  const { setMe } = useDemo();
  return (
    <div>
      <h1 className="text-[22px] font-bold text-slate-900">Vem är du?</h1>
      <p className="text-[13.5px] text-slate-500 mt-1 mb-4 leading-relaxed">
        I det riktiga systemet loggar du in en gång och förblir inloggad. I demon väljer du bara ett namn.
      </p>
      <ul className="space-y-2">
        {PEOPLE.filter((p) => p.id !== STORE_PERSON_ID).map((p) => (
          <li key={p.id}>
            <button onClick={() => setMe(p.id)} className="w-full flex items-center gap-3 p-3 rounded-2xl bg-white border border-slate-200 text-left active:bg-slate-50 cursor-pointer">
              <Avatar personId={p.id} size="w-10 h-10 text-[13px]" />
              <span className="flex-1">
                <span className="block text-[15px] font-semibold text-slate-900">{p.name}</span>
                <span className="block text-[12.5px] text-slate-500">{p.role}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-slate-300" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── Home ──────────────────────────────────────────────────────────── */

export function MobileHome() {
  const { me, state, now } = useDemo();
  // useSearchParams, not window.location: after a client-side link ("Skanna nästa") the
  // browser URL is only updated once the new page has rendered.
  const wantsScan = useSearchParams().has('skanna');
  // Inside the desktop demo's phone frame there is no camera, so the scan button opens a simulated one.
  const [embedded] = useState(() => window.self !== window.top);
  const [scan, setScan] = useState<'closed' | 'camera' | 'manual'>(() =>
    wantsScan ? (embedded ? 'camera' : 'manual') : 'closed');
  const [q, setQ] = useState('');

  if (!me) return <Shell><IdentityPicker /></Shell>;
  const person = personById.get(me)!;
  const mine = TOOLS.map((t) => ({ t, s: state.get(t.id)! })).filter(({ s }) => s.status === 'ute' && s.holderId === me);

  const term = q.trim().toLowerCase();
  const results = term.length >= 2
    ? TOOLS.filter((t) => [t.name, t.code, t.category, t.brand].some((v) => v.toLowerCase().includes(term))).slice(0, 8)
    : [];

  return (
    <Shell>
      <h1 className="text-[22px] font-bold text-slate-900">Hej {first(me)}</h1>
      <p className="text-[13.5px] text-slate-500">{person.role} · {ORG.name}</p>

      <div className="mt-5">
        <button
          onClick={() => setScan(scan === 'closed' ? (embedded ? 'camera' : 'manual') : 'closed')}
          className="w-full flex items-center justify-center gap-2.5 h-16 rounded-2xl bg-blue-600 text-white text-[17px] font-semibold shadow-lg shadow-blue-600/25 active:bg-blue-700 cursor-pointer"
        >
          <ScanQrCode className="w-6 h-6" /> Skanna verktyg
        </button>
        {scan === 'manual' ? <ScanPanel embedded={embedded} /> : (
          <p className="mt-2 text-center text-[12.5px] text-slate-500">Skanna QR-koden och välj projekt, sen är det klart.</p>
        )}
        {scan === 'camera' && <DemoCamera onClose={() => setScan('closed')} onManual={() => setScan('manual')} />}
      </div>

      <section className="mt-7">
        <h2 className="flex items-baseline justify-between text-[15px] font-semibold text-slate-900 mb-2.5">
          Mina verktyg <span className="text-[13px] font-medium text-slate-400">{mine.length} st</span>
        </h2>
        {mine.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 p-5 text-center text-[13.5px] text-slate-500">
            Du har inga verktyg på dig just nu.
          </p>
        ) : (
          <ul className="space-y-2">
            {mine.map(({ t, s }) => (
              <li key={t.id}>
                <Link href={`/demo/verktyg/v/${t.code}`} className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-slate-200 active:bg-slate-50">
                  <ToolIcon category={t.category} className="w-11 h-11" iconClass="w-5 h-5" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-semibold text-slate-900 truncate">{t.name}</span>
                    <span className="flex items-center gap-1.5 text-[12.5px] text-slate-500 mt-0.5">
                      {t.code} · <ProjectTag projectId={s.projectId} /> · {s.since ? timeAgo(s.since, now) : ''}
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-300" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-7">
        <h2 className="text-[15px] font-semibold text-slate-900 mb-2.5">Var finns…?</h2>
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Sök t.ex. kärnborr, K 770 eller SC-031"
            aria-label="Sök verktyg"
            className="w-full h-12 pl-10 pr-3 rounded-xl bg-white border border-slate-200 text-[15px] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400"
          />
        </div>
        {results.length > 0 && (
          <ul className="mt-2 rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100 overflow-hidden">
            {results.map((t) => <WhereRow key={t.id} tool={t} />)}
          </ul>
        )}
        {term.length >= 2 && results.length === 0 && <p className="mt-2 text-[13px] text-slate-500">Inga träffar.</p>}
      </section>
    </Shell>
  );
}

function WhereRow({ tool }: { tool: Tool }) {
  const { state, now } = useDemo();
  const s = state.get(tool.id)!;
  const holder = s.holderId ? personById.get(s.holderId) : null;
  return (
    <li className="flex items-center gap-3 px-3.5 py-3">
      <Link href={`/demo/verktyg/v/${tool.code}`} className="flex-1 min-w-0 flex items-center gap-3">
        <ToolIcon category={tool.category} />
        <span className="min-w-0">
          <span className="block text-[14px] font-semibold text-slate-900 truncate">{tool.name} <span className="text-slate-400 font-medium text-[12px]">{tool.code}</span></span>
          <span className="block text-[12.5px] text-slate-500 truncate">
            {s.status === 'ute' && holder
              ? <>Hos {holder.name} · {projectById.get(s.projectId!)?.code} · {s.since ? timeAgo(s.since, now) : ''}</>
              : s.status === 'forrad' ? `I förrådet` : s.status === 'service' ? 'På service' : 'Saknas'}
          </span>
        </span>
      </Link>
      {holder ? (
        <a href={`tel:${holder.phone.replace(/[\s-]/g, '')}`} className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0" aria-label={`Ring ${holder.name}`}>
          <Phone className="w-4 h-4" />
        </a>
      ) : <StatusBadge status={s.status} />}
    </li>
  );
}

/** Desktop demo only: stands in for the phone camera and "reads" the next label in the store room. */
function DemoCamera({ onClose, onManual }: { onClose: () => void; onManual: () => void }) {
  const router = useRouter();
  const { state, me } = useDemo();
  // The next kind of tool the person doesn't already carry, so "Skanna nästa" doesn't read the same model twice.
  const [tool] = useState(() => {
    const shelf = shelfTools(state, TOOLS.length);
    const carried = new Set(TOOLS.filter((t) => state.get(t.id)?.holderId === me).map((t) => t.category));
    return shelf.find((t) => !carried.has(t.category)) ?? shelf[0] ?? null;
  });
  const [read, setRead] = useState(false);

  useEffect(() => {
    if (!tool) return;
    const found = window.setTimeout(() => setRead(true), 1400);
    const open = window.setTimeout(() => router.push(`/demo/verktyg/v/${tool.code}`), 2100);
    return () => {
      window.clearTimeout(found);
      window.clearTimeout(open);
    };
  }, [tool, router]);

  const corner = read ? 'border-emerald-400' : 'border-white';
  return (
    <div className="fixed inset-0 z-40 bg-[#05070d] text-white flex flex-col" role="dialog" aria-modal="true" aria-label="Skanna verktyg">
      <style>{'@keyframes camsweep{0%{top:12%}50%{top:84%}100%{top:12%}}'}</style>
      <div className="h-14 px-4 flex items-center justify-between shrink-0">
        <span className="text-[15px] font-semibold">Skanna verktyg</span>
        <button onClick={onClose} className="w-9 h-9 -mr-1.5 rounded-full flex items-center justify-center text-slate-300 hover:bg-white/10 cursor-pointer" aria-label="Stäng kameran">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        {tool ? (
          <>
            <div className="relative w-60 h-60">
              {['top-0 left-0 border-t-4 border-l-4 rounded-tl-2xl', 'top-0 right-0 border-t-4 border-r-4 rounded-tr-2xl', 'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl', 'bottom-0 right-0 border-b-4 border-r-4 rounded-br-2xl'].map((c) => (
                <span key={c} className={`absolute w-10 h-10 transition-colors ${corner} ${c}`} />
              ))}
              <div className="absolute inset-7 rounded-xl bg-white text-slate-900 flex flex-col items-center justify-center -rotate-3 shadow-2xl">
                <QRCodeSVG value={toolUrl(tool.code)} size={112} level="M" />
                <span className="mt-1.5 text-[15px] font-extrabold tracking-wide">{tool.code}</span>
              </div>
              {!read && (
                <span className="absolute left-4 right-4 h-0.5 rounded-full bg-emerald-400 shadow-[0_0_14px_3px_rgba(52,211,153,0.65)] animate-[camsweep_1.4s_ease-in-out_infinite] motion-reduce:hidden" />
              )}
            </div>
            <p aria-live="polite" className="mt-7 text-[15px] font-semibold">
              {read
                ? <span className="inline-flex items-center gap-1.5 text-emerald-400"><CircleCheck className="w-5 h-5" /> QR-kod läst · {tool.code}</span>
                : 'Rikta kameran mot QR-koden…'}
            </p>
            <p className="mt-1 text-[13px] text-slate-400">{read ? tool.name : 'Demo: kameran läser nästa etikett i förrådet.'}</p>
          </>
        ) : (
          <p className="text-[14px] text-slate-300">Inga verktyg står i förrådet just nu.</p>
        )}
      </div>
      <div className="px-4 pb-8 shrink-0">
        <button onClick={onManual} className="w-full h-12 rounded-2xl bg-white/10 text-[15px] font-semibold hover:bg-white/15 cursor-pointer">
          Skriv numret i stället
        </button>
      </div>
    </div>
  );
}

function ScanPanel({ embedded }: { embedded: boolean }) {
  const router = useRouter();
  const [num, setNum] = useState('');
  const [error, setError] = useState(false);
  return (
    <div className="mt-3 rounded-2xl bg-white border border-slate-200 p-4 space-y-4">
      <ol className="space-y-2.5">
        {[
          'Öppna kameran i mobilen och rikta den mot QR-koden på verktyget. Ingen app behövs.',
          'Välj vilket projekt verktyget ska till.',
          'Klart. Ledningen ser direkt att det står på dig.',
        ].map((text, i) => (
          <li key={text} className="flex gap-3 text-[13.5px] text-slate-600 leading-snug">
            <span className="w-6 h-6 rounded-full bg-blue-50 text-blue-700 text-[12px] font-bold flex items-center justify-center shrink-0">{i + 1}</span>
            <span className="pt-0.5">{text}</span>
          </li>
        ))}
      </ol>
      {embedded && (
        <p className="rounded-xl bg-blue-50 px-3 py-2.5 text-[12.5px] text-blue-800 leading-snug">
          I demon: klicka på en etikett till höger, så skannas den här i mobilen.
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const tool = findToolByCode(num);
          if (tool) router.push(`/demo/verktyg/v/${tool.code}`);
          else setError(true);
        }}
      >
        <label className="block text-[12.5px] font-semibold text-slate-500 mb-1.5" htmlFor="toolnum">Eller skriv numret på etiketten</label>
        <div className="flex gap-2">
          <div className="flex-1 min-w-0 flex items-center h-12 rounded-xl border border-slate-200 bg-slate-50 focus-within:ring-2 focus-within:ring-blue-500/30 focus-within:border-blue-400">
            <span className="pl-3.5 text-[16px] font-semibold text-slate-400">SC-</span>
            <input
              id="toolnum"
              value={num}
              onChange={(e) => { setNum(e.target.value.replace(/\D/g, '').slice(0, 3)); setError(false); }}
              inputMode="numeric"
              placeholder="012"
              className="flex-1 min-w-0 h-full bg-transparent px-1 text-[16px] font-semibold tracking-wider focus:outline-none"
            />
          </div>
          <button type="submit" className="shrink-0 px-4 h-12 rounded-xl bg-slate-900 text-white text-[15px] font-semibold cursor-pointer">Öppna</button>
        </div>
        {error && <p className="text-[12.5px] text-red-600 mt-1.5">Hittar inget verktyg med det numret (SC-001 till SC-{String(TOOLS.length).padStart(3, '0')}).</p>}
      </form>
    </div>
  );
}

/* ── Tool page (what a scanned QR code opens) ──────────────────────── */

type Action = 'uttag' | 'overta' | 'byt' | 'hittad';
type Flow =
  | { step: 'idle' }
  | { step: 'project'; action: Action }
  | { step: 'person' }
  | { step: 'report' }
  | { step: 'done'; title: string; detail: string };

const ACTION_ICON: Record<Action, React.ElementType> = { uttag: PackageOpen, hittad: PackageOpen, overta: ArrowLeftRight, byt: FolderKanban };

export function MobileTool({ code }: { code: string }) {
  const { me, state, events, now, act } = useDemo();
  const tool = findToolByCode(decodeURIComponent(code));
  const [flow, setFlow] = useState<Flow>({ step: 'idle' });
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const back = { href: HOME, label: 'Mina verktyg' };

  if (!tool) {
    return (
      <Shell back={back}>
        <div className="text-center py-16">
          <TriangleAlert className="w-10 h-10 text-amber-500 mx-auto" />
          <p className="text-[16px] font-semibold text-slate-900 mt-3">Hittar inget verktyg</p>
          <p className="text-[13.5px] text-slate-500 mt-1">Numret &quot;{decodeURIComponent(code)}&quot; finns inte.</p>
        </div>
      </Shell>
    );
  }
  if (!me) return <Shell back={back}><IdentityPicker /></Shell>;

  const s = state.get(tool.id)!;
  const holder = s.holderId ? personById.get(s.holderId) : null;
  const project = s.projectId ? projectById.get(s.projectId) : null;
  const mineNow = s.status === 'ute' && s.holderId === me;
  const history = events.filter((e) => e.toolId === tool.id).slice(-4).reverse();

  // The person's projects, best guess first: where they have tools right now (latest first), their
  // teams, then projects they lead. They are listed first and the first one is preselected.
  const myProjects = Array.from(new Set([
    ...TOOLS.map((t) => state.get(t.id)!)
      .filter((x) => x.status === 'ute' && x.holderId === me && x.projectId)
      .sort((a, b) => (b.since ?? 0) - (a.since ?? 0))
      .map((x) => x.projectId!),
    ...PROJECTS.filter((p) => p.team.includes(me)).map((p) => p.id),
    ...PROJECTS.filter((p) => p.leaderId === me).map((p) => p.id),
  ])).filter((id) => projectById.get(id)?.active);
  const rank = (id: string) => (myProjects.includes(id) ? myProjects.indexOf(id) : myProjects.length);

  // A tool in the store room opens straight on "which project?": scan, pick a project, done.
  const direct = flow.step === 'idle' && s.status === 'forrad';
  const action: Action | null = flow.step === 'project' ? flow.action : direct ? 'uttag' : null;
  const currentProject = s.projectId && projectById.get(s.projectId)?.active ? s.projectId : null;
  const suggested = action === 'byt' ? null : (action === 'overta' && currentProject) || myProjects[0] || null;
  const projectId = picked ?? suggested;

  const startProject = (next: Action) => {
    setPicked(null);
    setFlow({ step: 'project', action: next });
  };

  const run = async (input: Parameters<typeof act>[0], title: string, detail: string) => {
    setBusy(true);
    const res = await act(input);
    setBusy(false);
    if (res.ok) setFlow({ step: 'done', title, detail });
  };

  const base = { toolId: tool.id, byId: me, note: null };

  if (flow.step === 'done') {
    return (
      <Shell back={back}>
        <div className="text-center pt-10 pb-6">
          <span className="mx-auto w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center animate-[pop_.35s_cubic-bezier(0.23,1,0.32,1)]">
            <style>{'@keyframes pop{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}'}</style>
            <CircleCheck className="w-11 h-11 text-emerald-600" />
          </span>
          <h1 className="text-[22px] font-bold text-slate-900 mt-5">{flow.title}</h1>
          <p className="text-[15px] text-slate-600 mt-1.5">{flow.detail}</p>
          <p className="text-[13px] text-slate-400 mt-4">Ledningen ser det direkt.</p>
        </div>
        <div className="space-y-2.5">
          <Link href={`${HOME}?skanna=1`} className="flex items-center justify-center gap-2 h-14 rounded-2xl bg-blue-600 text-white text-[16px] font-semibold active:bg-blue-700">
            <ScanQrCode className="w-5 h-5" /> Skanna nästa
          </Link>
          <Link href={HOME} className="flex items-center justify-center h-14 rounded-2xl bg-white border border-slate-200 text-slate-800 text-[16px] font-semibold active:bg-slate-50">
            Mina verktyg
          </Link>
        </div>
      </Shell>
    );
  }

  return (
    <Shell back={back}>
      {/* Tool card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4">
        <div className="flex items-start gap-3.5">
          <ToolIcon category={tool.category} className="w-14 h-14 rounded-2xl" iconClass="w-7 h-7" />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-slate-400 tracking-wider">{tool.code} · {tool.category.toUpperCase()}</p>
            <h1 className="text-[19px] font-bold text-slate-900 leading-snug">{tool.name}</h1>
            <div className="mt-1.5"><StatusBadge status={s.status} size="md" /></div>
          </div>
        </div>
        <div className="mt-4 pt-3.5 border-t border-slate-100 text-[14px] text-slate-600">
          {s.status === 'forrad' && <p>Står i {ORG.store}.</p>}
          {s.status === 'ute' && holder && (
            mineNow ? (
              <p>Står på <b className="text-slate-900">dig</b> · <ProjectTag projectId={s.projectId} /> {project?.name} · sedan {s.since ? timeAgo(s.since, now) : ''}</p>
            ) : (
              <div className="flex items-center gap-3">
                <Avatar personId={holder.id} size="w-10 h-10 text-[13px]" />
                <p className="flex-1 min-w-0">Hos <b className="text-slate-900">{holder.name}</b><br /><span className="text-[13px] text-slate-500"><ProjectTag projectId={s.projectId} /> {project?.name} · {s.since ? timeAgo(s.since, now) : ''}</span></p>
                <a href={`tel:${holder.phone.replace(/[\s-]/g, '')}`} className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center" aria-label={`Ring ${holder.name}`}>
                  <Phone className="w-5 h-5" />
                </a>
              </div>
            )
          )}
          {s.status === 'service' && <p>På service sedan {s.since ? timeAgo(s.since, now) : ''}{s.note ? ` – ${s.note}` : ''}. Kan inte tas ut förrän den är tillbaka.</p>}
          {s.status === 'saknas' && <p className="text-red-700">Markerad som saknad{s.note ? `: ${s.note}` : ''}.</p>}
        </div>
      </div>

      {/* Steps */}
      {action && (
        <div className="mt-5">
          <h2 className="text-[16px] font-semibold text-slate-900 mb-2.5">
            {action === 'byt' ? 'Vilket projekt flyttar den till?' : action === 'uttag' ? 'Vilket projekt ska den till?' : 'Till vilket projekt?'}
          </h2>
          <ul className="space-y-2">
            {PROJECTS.filter((p) => p.active && !(action === 'byt' && p.id === s.projectId))
              .sort((a, b) => rank(a.id) - rank(b.id))
              .map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => setPicked(p.id)}
                    aria-pressed={projectId === p.id}
                    className={`w-full flex items-center gap-3 p-3.5 rounded-2xl border text-left cursor-pointer ${projectId === p.id ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-slate-200 bg-white'}`}
                  >
                    <ProjectTag projectId={p.id} className="text-[13px] px-2 py-1.5" />
                    <span className="flex-1 min-w-0">
                      <span className="block text-[15px] font-semibold text-slate-900 truncate">{p.name}</span>
                      <span className="block text-[12.5px] text-slate-500">{p.place}{myProjects.includes(p.id) ? ' · ditt projekt' : ''}</span>
                    </span>
                    <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${projectId === p.id ? 'border-blue-600 bg-blue-600' : 'border-slate-300'}`}>
                      {projectId === p.id && <span className="w-2 h-2 rounded-full bg-white" />}
                    </span>
                  </button>
                </li>
              ))}
          </ul>
          <div className="sticky bottom-0 -mx-4 px-4 pt-3 pb-4 mt-3 bg-gradient-to-t from-slate-50 via-slate-50 to-slate-50/0 space-y-2">
            <BigButton
              icon={ACTION_ICON[action]}
              disabled={!projectId || busy}
              onClick={() => {
                if (!projectId) return;
                const code = projectById.get(projectId)!.code;
                // Pin the step: the registration shows up in the state at once, and the screen
                // should stay put until the confirmation replaces it.
                setFlow({ step: 'project', action });
                if (action === 'uttag' || action === 'hittad') {
                  run({ ...base, type: 'uttag', personId: me, projectId, fromId: null }, action === 'hittad' ? 'Tack! Nu står den på dig' : 'Registrerat på dig', `${tool.name} · Projekt ${code}`);
                } else if (action === 'overta') {
                  run({ ...base, type: 'overlamning', personId: me, projectId, fromId: s.holderId }, 'Nu står den på dig', `Övertagen från ${first(s.holderId)} · Projekt ${code}`);
                } else {
                  run({ ...base, type: 'byt_projekt', personId: me, projectId, fromId: null }, 'Projekt bytt', `${tool.name} · nu på ${code}`);
                }
              }}
            >
              {action === 'byt' ? 'Flytta' : action === 'overta' ? 'Ta över' : 'Ta ut'}{projectId ? ` till ${projectById.get(projectId)?.code}` : ''}
            </BigButton>
            {direct ? (
              <Link href={HOME} className="flex items-center justify-center w-full h-11 text-[15px] font-medium text-slate-500">Avbryt</Link>
            ) : (
              <button onClick={() => setFlow({ step: 'idle' })} className="w-full h-11 text-[15px] font-medium text-slate-500 cursor-pointer">Avbryt</button>
            )}
          </div>
        </div>
      )}

      {flow.step === 'person' && (
        <div className="mt-5">
          <h2 className="text-[16px] font-semibold text-slate-900 mb-2.5">Vem tar över den?</h2>
          <ul className="space-y-2">
            {PEOPLE.filter((p) => p.id !== me && p.id !== STORE_PERSON_ID)
              .sort((a, b) => {
                const team = s.projectId ? projectById.get(s.projectId)?.team ?? [] : [];
                return Number(team.includes(b.id)) - Number(team.includes(a.id));
              })
              .map((p) => (
                <li key={p.id}>
                  <button
                    disabled={busy}
                    onClick={() => run({ ...base, type: 'overlamning', personId: p.id, projectId: s.projectId!, fromId: me }, `Överlämnad till ${p.name.split(' ')[0]}`, `${tool.name} · Projekt ${project?.code}`)}
                    className="w-full flex items-center gap-3 p-3 rounded-2xl bg-white border border-slate-200 text-left active:bg-slate-50 cursor-pointer"
                  >
                    <Avatar personId={p.id} size="w-10 h-10 text-[13px]" />
                    <span className="flex-1">
                      <span className="block text-[15px] font-semibold text-slate-900">{p.name}</span>
                      <span className="block text-[12.5px] text-slate-500">{p.role}</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-300" />
                  </button>
                </li>
              ))}
          </ul>
          <button onClick={() => setFlow({ step: 'idle' })} className="w-full h-11 mt-2 text-[15px] font-medium text-slate-500 cursor-pointer">Avbryt</button>
        </div>
      )}

      {flow.step === 'report' && (
        <div className="mt-5">
          <h2 className="text-[16px] font-semibold text-slate-900 mb-2.5">Vad är fel?</h2>
          <div className="space-y-2">
            {['Trasig, fungerar inte', 'Behöver service', 'Saknar tillbehör', 'Skadad sladd eller slang'].map((reason) => (
              <button
                key={reason}
                disabled={busy}
                onClick={() => run({ ...base, type: 'service', personId: null, projectId: null, fromId: me, note: reason }, 'Felanmäld', 'Lämna den i förrådet så tar vi hand om den.')}
                className="w-full p-3.5 rounded-2xl bg-white border border-slate-200 text-left text-[15px] font-medium text-slate-900 active:bg-slate-50 cursor-pointer"
              >
                {reason}
              </button>
            ))}
          </div>
          <button onClick={() => setFlow({ step: 'idle' })} className="w-full h-11 mt-2 text-[15px] font-medium text-slate-500 cursor-pointer">Avbryt</button>
        </div>
      )}

      {flow.step === 'idle' && !direct && (
        <div className="mt-5 space-y-2.5">
          {mineNow && (
            <>
              <BigButton icon={PackageCheck} disabled={busy} onClick={() => run({ ...base, type: 'retur', personId: null, projectId: null, fromId: me }, 'Tillbaka i förrådet', `${tool.name} · ${tool.code}`)}>
                Lämna tillbaka
              </BigButton>
              <SecondaryButton icon={ArrowLeftRight} onClick={() => setFlow({ step: 'person' })}>Lämna över till kollega</SecondaryButton>
              <SecondaryButton icon={FolderKanban} onClick={() => startProject('byt')}>Byt projekt</SecondaryButton>
              <SecondaryButton icon={Wrench} onClick={() => setFlow({ step: 'report' })}>Rapportera fel</SecondaryButton>
            </>
          )}
          {s.status === 'ute' && !mineNow && (
            <BigButton icon={ArrowLeftRight} onClick={() => startProject('overta')}>Jag har tagit över den</BigButton>
          )}
          {s.status === 'saknas' && (
            <BigButton icon={CircleCheck} onClick={() => startProject('hittad')}>Jag har hittat den</BigButton>
          )}
        </div>
      )}

      {flow.step === 'idle' && !direct && history.length > 0 && (
        <section className="mt-7">
          <h2 className="text-[13px] font-semibold text-slate-500 uppercase tracking-wider mb-2">Senaste händelser</h2>
          <ul className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
            {history.map((e) => {
              const d = describeEvent(e, false);
              return (
                <li key={e.id} className="flex items-start gap-3 px-3.5 py-3">
                  <EventIcon type={e.type} />
                  <div className="min-w-0">
                    <p className="text-[13.5px] text-slate-700 leading-snug">{d.title}</p>
                    <p className="text-[12px] text-slate-400 mt-0.5">{formatDateTime(e.ts)} · {d.meta}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          {s.status === 'ute' && s.outSince && (
            <p className="text-[12px] text-slate-400 mt-2">Har varit ute från förrådet i {daysSince(s.outSince, now)} dagar.</p>
          )}
        </section>
      )}
    </Shell>
  );
}

function BigButton({ icon: Icon, onClick, disabled, children }: { icon?: React.ElementType; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="w-full flex items-center justify-center gap-2.5 h-14 rounded-2xl bg-blue-600 text-white text-[17px] font-semibold shadow-lg shadow-blue-600/20 active:bg-blue-700 disabled:bg-slate-300 disabled:shadow-none cursor-pointer disabled:cursor-not-allowed"
    >
      {Icon && <Icon className="w-5 h-5" />} {children}
    </button>
  );
}

function SecondaryButton({ icon: Icon, onClick, children }: { icon: React.ElementType; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 h-13 py-3.5 px-4 rounded-2xl bg-white border border-slate-200 text-[15px] font-medium text-slate-800 active:bg-slate-50 cursor-pointer">
      <Icon className="w-5 h-5 text-slate-400" /> {children}
      <ChevronRight className="w-4 h-4 text-slate-300 ml-auto" />
    </button>
  );
}
