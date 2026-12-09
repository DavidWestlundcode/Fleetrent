'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { buildSeedEvents, deriveState, personById, type DemoEvent, type EventInput, type ToolState } from '@/lib/demo-verktyg/data';

type Sync = 'connecting' | 'live' | 'local' | 'offline';

interface DemoCtx {
  now: number;
  /** Every event, oldest first: generated history plus what was registered during the demo. */
  events: DemoEvent[];
  state: Map<string, ToolState>;
  sync: Sync;
  act: (input: EventInput) => Promise<{ ok: boolean; error?: string }>;
  reset: () => Promise<void>;
  /** Events registered on other devices since this page opened, newest last. */
  remote: DemoEvent[];
  /** The person this device acts as in the mobile view (stands in for a login). */
  me: string | null;
  setMe: (id: string | null) => void;
}

const Ctx = createContext<DemoCtx | null>(null);

const API = '/api/demo/verktyg';
const ME_KEY = 'fleetos-verktyg-demo:me';
const POLL_MS = 2500;
const IDLE_POLL_MS = 60_000;
const IDLE_AFTER_MS = 3 * 3_600_000;

const noopSubscribe = () => () => {};

/** True only in the browser after hydration: the demo data depends on the device's clock. */
export function useMounted() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

export function VerktygDemoProvider({ children }: { children: React.ReactNode }) {
  const [base] = useState(() => Math.floor(Date.now() / 600_000) * 600_000);
  const seed = useMemo(() => buildSeedEvents(base), [base]);

  const [server, setServer] = useState<DemoEvent[]>([]);
  const [pending, setPending] = useState<DemoEvent[]>([]);
  const [localOnly, setLocalOnly] = useState<DemoEvent[]>([]);
  const [remote, setRemote] = useState<DemoEvent[]>([]);
  const [sync, setSync] = useState<Sync>('connecting');
  const [now, setNow] = useState(() => Date.now());
  // Only a known person counts: a stale or edited value would otherwise break the phone pages.
  const [me, setMeState] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const id = window.localStorage.getItem(ME_KEY);
    return id && personById.has(id) ? id : null;
  });

  const ownIds = useRef(new Set<string>());
  const knownIds = useRef<Set<string> | null>(null);
  const inflight = useRef(false);

  const setMe = useCallback((id: string | null) => {
    setMeState(id);
    if (id) window.localStorage.setItem(ME_KEY, id);
    else window.localStorage.removeItem(ME_KEY);
  }, []);

  const poll = useCallback(async () => {
    if (inflight.current) return;
    inflight.current = true;
    try {
      const res = await fetch(API, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const json = (await res.json()) as { events: DemoEvent[]; shared: boolean };
      const ids = new Set(json.events.map((e) => e.id));
      // Events from other devices: everything new that this page did not create itself.
      if (knownIds.current) {
        const fresh = json.events.filter((e) => !knownIds.current!.has(e.id) && !ownIds.current.has(e.id));
        if (fresh.length) setRemote((r) => [...r, ...fresh].slice(-20));
      }
      knownIds.current = ids;
      // Keep just-confirmed events that a slightly older GET did not include yet.
      setServer((prev) => {
        const next = [...json.events, ...prev.filter((e) => !ids.has(e.id) && Date.now() - e.ts < 15_000)];
        // Same list as before: keep the old array so nothing re-renders on a quiet poll.
        return next.length === prev.length && next.every((e, i) => e.id === prev[i].id) ? prev : next;
      });
      setSync(json.shared ? 'live' : 'local');
    } catch {
      setSync('offline');
    } finally {
      inflight.current = false;
    }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const started = Date.now();
    const loop = async () => {
      if (document.visibilityState === 'visible') await poll();
      if (stopped) return;
      timer = setTimeout(loop, Date.now() - started > IDLE_AFTER_MS ? IDLE_POLL_MS : POLL_MS);
    };
    loop();
    const onVisible = () => {
      if (document.visibilityState === 'visible') poll();
    };
    document.addEventListener('visibilitychange', onVisible);
    const clock = setInterval(() => setNow(Date.now()), 20_000);
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearInterval(clock);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [poll]);

  const act = useCallback(async (input: EventInput) => {
    const temp: DemoEvent = { ...input, id: `tmp-${Math.random().toString(36).slice(2)}`, ts: Date.now(), live: true };
    setPending((p) => [...p, temp]);
    setNow(Date.now());
    try {
      const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
      const json = await res.json().catch(() => ({}));
      if (res.status >= 400 && res.status < 500) return { ok: false, error: json.error ?? 'Kunde inte registrera' };
      if (!res.ok) throw new Error('server');
      const event = json.event as DemoEvent;
      ownIds.current.add(event.id);
      knownIds.current?.add(event.id);
      setServer((s) => (s.some((e) => e.id === event.id) ? s : [...s, event]));
      return { ok: true };
    } catch {
      // No connection: keep it on this device so the demo can go on.
      setLocalOnly((l) => [...l, temp]);
      setSync('offline');
      return { ok: true };
    } finally {
      setPending((p) => p.filter((e) => e.id !== temp.id));
    }
  }, []);

  const reset = useCallback(async () => {
    await fetch(API, { method: 'DELETE' }).catch(() => null);
    knownIds.current = new Set();
    setServer([]);
    setLocalOnly([]);
    setPending([]);
    setRemote([]);
  }, []);

  const events = useMemo(
    () => [...seed, ...server, ...localOnly, ...pending].sort((a, b) => a.ts - b.ts),
    [seed, server, localOnly, pending],
  );
  const state = useMemo(() => deriveState(events), [events]);

  const value = useMemo<DemoCtx>(
    () => ({ now, events, state, sync, act, reset, remote, me, setMe }),
    [now, events, state, sync, act, reset, remote, me, setMe],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDemo() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useDemo must be used inside VerktygDemoProvider');
  return ctx;
}
