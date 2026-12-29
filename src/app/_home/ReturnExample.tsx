'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { CheckCircle2, QrCode, Wrench } from 'lucide-react';
import { EventCard } from '@/components/public/Marketing';
import s from './story.module.css';

const ReturnContext = createContext<{ damaged: boolean; choose: (value: boolean) => void }>({
  damaged: false, choose: () => {},
});

export function ReturnExample({ children }: { children: ReactNode }) {
  const [damaged, choose] = useState(false);
  return <ReturnContext.Provider value={{ damaged, choose }}>{children}</ReturnContext.Provider>;
}

export function ReturnNotice() {
  const { damaged } = useContext(ReturnContext);
  return <EventCard icon={QrCode} tone={damaged ? 'amber' : 'jade'} title="Retur registrerad via QR"
    meta={`Toyota 8FBN25 · ${damaged ? 'Till service' : 'Åter i lager'}`} />;
}

export function MachineStatus({ initial = false }: { initial?: boolean }) {
  const { damaged } = useContext(ReturnContext);
  return damaged && !initial
    ? <span className={s.service}><Wrench size={15} aria-hidden />Service</span>
    : <span className={s.stock}><CheckCircle2 size={15} aria-hidden />I lager</span>;
}

export function Condition() {
  const { damaged } = useContext(ReturnContext);
  return damaged ? 'Skadad' : 'Bra skick';
}

export function TestReturn() {
  const { damaged, choose } = useContext(ReturnContext);
  return (
    <>
      <fieldset className={s.test}>
        <legend>Testa en retur <span>Exempeldata</span></legend>
        <div role="group" aria-label="Truckens skick">
          <button type="button" aria-pressed={!damaged} onClick={() => choose(false)}>
            <CheckCircle2 size={18} aria-hidden />Bra skick
          </button>
          <button type="button" aria-pressed={damaged} onClick={() => choose(true)}>
            <Wrench size={18} aria-hidden />Skadad
          </button>
        </div>
        <p role="status" aria-atomic="true">
          {damaged
            ? 'Trucken går till service. Kontoret ser att den inte kan bokas medan den åtgärdas.'
            : 'Trucken är tillbaka i lager. Kontoret ser direkt att den kan bokas igen.'}
        </p>
      </fieldset>
      <noscript>
        Bra skick ger statusen I lager och trucken kan bokas igen. En skadad truck får statusen Service och kan inte bokas medan den åtgärdas.
      </noscript>
    </>
  );
}
