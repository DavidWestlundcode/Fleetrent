import Image from 'next/image';
import { QRCodeSVG } from 'qrcode.react';
import { Camera, CheckCircle2, Clock, QrCode } from 'lucide-react';

/*
 * Step 3 of the flow tour: someone scans the QR label on a machine and registers the return.
 * Drawn in code on request (2026-12-15) instead of a photo or screenshot. The phone's screens
 * mirror the real pages, so keep them in step with the app:
 *   camera -> /qr/[id] (machine facts, "Aktiv uthyrning", "Avsluta order") -> /return/[id]
 *   step 1 ("Maskinens skick vid retur", "Drifttimmar vid retur", "Nästa") -> step 2
 *   ("Kommentar och dokumentation", "Sammanfattning", "Avsluta order") -> "Order avslutad!".
 * The order is the demo's FR-202605-4421 (src/app/demo/page.tsx), like the rest of the tour.
 *
 * Motion lives in globals.css (.qr-*). The animations only run under .qr-play, which FlowTour
 * sets while this step is active, so they replay on every visit. Without it every element rests
 * in its final state (the "Order avslutad!" screen), which is also what reduced motion shows.
 * Sizes are in cqw: the stage, the label and the phone screen are size containers, so the scene
 * scales as one picture. The QR code is real and opens the interactive demo.
 */

const QR_VALUE = 'https://www.fleetos.se/demo';

/** The printed machine label. Its insides are sized in % of its own width (inner @container). */
function QrLabel({ className = '', scanning = false }: { className?: string; scanning?: boolean }) {
  return (
    <div className={`rounded-[1.2cqw] bg-white ${className}`}>
      <div className="@container">
        <div className="p-[8cqw]">
          <div className="flex items-center gap-[3cqw] text-[8cqw] font-semibold text-slate-900 leading-none">
            <span className="relative block w-[10.5cqw] h-[7cqw]">
              <Image src="/logo.png" alt="" fill sizes="40px" className="object-contain" />
            </span>
            FleetOS
          </div>
          <div className="relative mt-[6cqw]">
            <QRCodeSVG value={QR_VALUE} size={256} level="M" fgColor="#0B1630" style={{ display: 'block', width: '100%', height: 'auto' }} />
            {scanning && (
              <span className="qr-scanline absolute -inset-x-[3cqw] h-[1.8cqw] -mt-[0.9cqw] rounded-full bg-jade shadow-[0_0_6cqw_2cqw_rgba(91,200,161,0.55)]" />
            )}
          </div>
          <p className="mt-[6cqw] text-[9.5cqw] font-bold text-slate-900 leading-tight">Toyota 8FBN25</p>
          <p className="mt-[1cqw] text-[7cqw] font-mono text-slate-500 leading-tight">TRK-001</p>
        </div>
      </div>
    </div>
  );
}

/** A finger tap on a button: a ring that swells and fades (delay = its moment in the timeline). */
function Tap({ delay }: { delay: number }) {
  return (
    <span
      className="qr-tap absolute left-1/2 top-1/2 w-[16cqw] h-[16cqw] -ml-[8cqw] -mt-[8cqw] rounded-full bg-slate-900/25 ring-[0.7cqw] ring-white/90"
      style={{ animationDelay: `${delay}ms` }}
    />
  );
}

const BRACKETS = [
  'left-0 top-0 border-l-[1.6cqw] border-t-[1.6cqw] rounded-tl-[4cqw]',
  'right-0 top-0 border-r-[1.6cqw] border-t-[1.6cqw] rounded-tr-[4cqw]',
  'left-0 bottom-0 border-l-[1.6cqw] border-b-[1.6cqw] rounded-bl-[4cqw]',
  'right-0 bottom-0 border-r-[1.6cqw] border-b-[1.6cqw] rounded-br-[4cqw]',
];

const card = 'rounded-[4.5cqw] bg-white p-[4.5cqw]';
const cardTitle = 'text-[5cqw] font-bold text-slate-900 leading-tight';
const returnHeader = (
  <div className="bg-slate-800 border-b border-slate-700 px-[5cqw] pt-[14cqw] pb-[3.5cqw] leading-tight">
    <p className="text-[5.5cqw] font-bold text-white">Returregistrering</p>
    <p className="mt-[1cqw] text-[3.8cqw] text-slate-400">Toyota 8FBN25 · FR-202605-4421</p>
  </div>
);

export default function FlowQrScene({ play }: { play: boolean }) {
  return (
    <div className={`absolute inset-0 overflow-hidden qr-metal ${play ? 'qr-play' : ''}`}>
      {/* The machine: a painted panel with a seam, bolts and a hazard stripe */}
      <span className="absolute inset-x-0 top-[44cqw] h-[0.4cqw] bg-black/20 shadow-[0_0.3cqw_0_rgba(255,255,255,0.35)]" />
      {['left-[2.5cqw] top-[2.5cqw]', 'right-[2.5cqw] top-[2.5cqw]', 'left-[2.5cqw] top-[40cqw]', 'right-[2.5cqw] top-[40cqw]'].map((p) => (
        <span key={p} className={`qr-bolt absolute w-[1.7cqw] h-[1.7cqw] rounded-full ${p}`} />
      ))}
      <span className="qr-hazard absolute inset-x-0 bottom-0 h-[6cqw]" />

      {/* The label on the machine */}
      <QrLabel className="absolute left-[11cqw] top-[7.5cqw] w-[24cqw] rotate-[-1.5deg] shadow-[0_1.2cqw_2.4cqw_-0.8cqw_rgba(80,50,0,0.5)]" />

      {/* The phone, held up to the label */}
      <div className="absolute right-[10cqw] top-[4cqw] w-[31cqw] rotate-[-3deg]">
        <div className="qr-phone">
          <div className="rounded-[4.4cqw] bg-[#0b0e14] p-[0.9cqw] shadow-[0_3cqw_6cqw_-1.5cqw_rgba(60,35,0,0.65)]">
            <div className="@container relative aspect-[390/844] overflow-hidden rounded-[3.6cqw] bg-slate-900">
              <span className="absolute z-20 left-1/2 top-[3.2cqw] w-[26cqw] h-[7.5cqw] -ml-[13cqw] rounded-full bg-black" />

              {/* 1. The camera finds the label, locks on and offers the link */}
              <div className="absolute inset-0 qr-metal">
                <div className="qr-focus absolute left-[16cqw] right-[16cqw] top-[42cqw]">
                  <QrLabel scanning className="w-full" />
                </div>
                <div className="qr-viewfinder absolute left-[9cqw] right-[9cqw] top-[35cqw] h-[109cqw]">
                  {BRACKETS.map((c) => (
                    <span key={c} className={`qr-bracket absolute w-[14cqw] h-[14cqw] ${c}`} />
                  ))}
                </div>
                <span className="absolute inset-0 shadow-[inset_0_0_14cqw_rgba(40,25,0,0.45)]" />
                <div className="qr-pill absolute left-[12cqw] right-[12cqw] bottom-[22cqw] flex items-center justify-center gap-[2.5cqw] whitespace-nowrap rounded-full bg-white py-[3cqw] text-[5.5cqw] font-semibold text-slate-900 shadow-[0_2cqw_5cqw_-1cqw_rgba(0,0,0,0.45)]">
                  <QrCode className="w-[5.5cqw] h-[5.5cqw]" strokeWidth={2.25} />
                  fleetos.se
                  <Tap delay={2800} />
                </div>
              </div>

              {/* 2. The machine's page in FleetOS (/qr/[id]) */}
              <div className="qr-screen qr-screen-b absolute inset-0 bg-slate-900 px-[5cqw] pt-[15cqw]">
                <div className={card}>
                  <div className="flex items-start justify-between gap-[2cqw]">
                    <p className="text-[6cqw] font-bold text-slate-900 leading-tight">Toyota 8FBN25</p>
                    <span className="shrink-0 rounded-full bg-blue-50 px-[2.8cqw] py-[1.1cqw] text-[3.8cqw] font-semibold text-blue-700 ring-1 ring-blue-200">Uthyrd</span>
                  </div>
                  <div className="mt-[3.5cqw] grid grid-cols-2 gap-[2.4cqw]">
                    {[['Intern kod', 'TRK-001'], ['Serienummer', '31842'], ['Kapacitet', '2 500 kg'], ['Drifttimmar', '1 186 h']].map(([k, v]) => (
                      <div key={k} className="rounded-[2.8cqw] bg-slate-50 p-[2.6cqw] leading-tight">
                        <p className="text-[3.4cqw] text-slate-400">{k}</p>
                        <p className="mt-[0.6cqw] text-[4.2cqw] font-semibold text-slate-800">{v}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className={`${card} mt-[3.5cqw]`}>
                  <p className={`${cardTitle} flex items-center gap-[2cqw]`}>
                    <Clock className="w-[5cqw] h-[5cqw] text-blue-500" strokeWidth={2.25} />
                    Aktiv uthyrning
                  </p>
                  <p className="mt-[3.5cqw] text-[3.8cqw] text-slate-400">Kund</p>
                  <p className="text-[4.6cqw] font-semibold text-slate-800 leading-tight">Lindström Bygg AB</p>
                  <div className="mt-[3.5cqw] rounded-[3cqw] bg-amber-50 p-[3.2cqw] leading-tight">
                    <p className="text-[3.8cqw] text-slate-400">Planerad retur</p>
                    <p className="mt-[0.6cqw] text-[4.6cqw] font-bold text-amber-700">10 jun 2026</p>
                  </div>
                </div>
                <div className="relative mt-[4cqw] flex items-center justify-center gap-[2cqw] rounded-[3.5cqw] bg-emerald-600 py-[4cqw] text-[4.8cqw] font-bold text-white">
                  <CheckCircle2 className="w-[5cqw] h-[5cqw]" strokeWidth={2.25} />
                  Avsluta order
                  <Tap delay={4150} />
                </div>
              </div>

              {/* 3. The return, step 1 (/return/[id]) */}
              <div className="qr-screen qr-screen-c absolute inset-0 bg-slate-900">
                {returnHeader}
                <div className="px-[5cqw] pt-[4.5cqw]">
                  <div className={card}>
                    <p className={cardTitle}>Maskinens skick vid retur</p>
                    {['Bra skick', 'Skadad', 'Kräver service', 'Kräver kontroll'].map((c, i) => (
                      <div
                        key={c}
                        className={`mt-[2.4cqw] rounded-[2.8cqw] border-[0.6cqw] px-[3.5cqw] py-[2.4cqw] text-[4.2cqw] font-semibold ${i === 0 ? 'qr-select border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-500'}`}
                      >
                        {c}
                      </div>
                    ))}
                  </div>
                  <div className={`${card} mt-[3.5cqw]`}>
                    <p className={cardTitle}>Drifttimmar vid retur</p>
                    <div className="mt-[2.8cqw] rounded-[2.8cqw] border-[0.5cqw] border-slate-200 bg-slate-50 py-[2.6cqw] text-center text-[6cqw] font-semibold text-slate-900 tabular-nums">
                      <span className="qr-hours">1 248</span>
                    </div>
                    <p className="mt-[2cqw] text-[3.4cqw] text-slate-400">Vid avresa: 1 186 h</p>
                  </div>
                  <div className="relative mt-[4cqw] rounded-[3.5cqw] bg-blue-600 py-[4cqw] text-center text-[4.8cqw] font-bold text-white">
                    Nästa →
                    <Tap delay={5650} />
                  </div>
                </div>
              </div>

              {/* 4. The return, step 2: comment, photos, summary, finish */}
              <div className="qr-screen qr-screen-d absolute inset-0 bg-slate-900">
                {returnHeader}
                <div className="px-[5cqw] pt-[4.5cqw]">
                  <div className={card}>
                    <p className={cardTitle}>Kommentar och dokumentation</p>
                    <p className="mt-[3cqw] rounded-[2.8cqw] border-[0.5cqw] border-slate-200 bg-slate-50 px-[3cqw] pt-[2.6cqw] pb-[7cqw] text-[3.6cqw] text-slate-400 leading-snug">
                      Beskriv maskinens skick, eventuella skador eller avvikelser...
                    </p>
                    <div className="mt-[3cqw] grid grid-cols-3 gap-[2cqw]">
                      {[0, 1].map((i) => (
                        <span key={i} className="qr-photo aspect-square rounded-[2.4cqw]" />
                      ))}
                      <span className="aspect-square rounded-[2.4cqw] border-[0.5cqw] border-dashed border-slate-300 flex items-center justify-center">
                        <Camera className="w-[5.5cqw] h-[5.5cqw] text-slate-400" strokeWidth={2} />
                      </span>
                    </div>
                  </div>
                  <div className={`${card} mt-[3.5cqw]`}>
                    <p className={cardTitle}>Sammanfattning</p>
                    {[['Skick', 'Bra skick'], ['Drifttimmar', '1 248 h'], ['Foton', '2 st']].map(([k, v]) => (
                      <p key={k} className="mt-[2.2cqw] flex justify-between text-[4cqw] leading-tight">
                        <span className="text-slate-500">{k}</span>
                        <span className="font-semibold text-slate-900">{v}</span>
                      </p>
                    ))}
                  </div>
                  <div className="mt-[4cqw] flex gap-[2.5cqw] text-[4.4cqw] font-bold text-white">
                    <span className="flex-1 rounded-[3.5cqw] bg-slate-700 py-[4cqw] text-center">← Tillbaka</span>
                    <span className="relative flex-1 flex items-center justify-center gap-[1.5cqw] rounded-[3.5cqw] bg-emerald-600 py-[4cqw]">
                      <CheckCircle2 className="w-[4.6cqw] h-[4.6cqw]" strokeWidth={2.25} />
                      Avsluta order
                      <Tap delay={7100} />
                    </span>
                  </div>
                </div>
              </div>

              {/* 5. Done */}
              <div className="qr-screen qr-screen-e absolute inset-0 bg-slate-900 flex items-center px-[5cqw]">
                <div className="w-full rounded-[5cqw] bg-white p-[6cqw] text-center">
                  <span className="qr-check mx-auto flex items-center justify-center w-[17cqw] h-[17cqw] rounded-full bg-emerald-100">
                    <CheckCircle2 className="w-[9cqw] h-[9cqw] text-emerald-600" strokeWidth={2.25} />
                  </span>
                  <p className="mt-[4cqw] text-[6.5cqw] font-bold text-slate-900">Order avslutad!</p>
                  <p className="mt-[2cqw] text-[4.2cqw] text-slate-500 leading-snug text-balance">Toyota 8FBN25 har markerats som tillbaka i lager.</p>
                  <div className="mt-[5cqw] rounded-[3cqw] bg-slate-50 p-[4cqw] text-left text-[3.9cqw] text-slate-600 leading-tight">
                    {[['Maskin', 'Toyota 8FBN25'], ['Kund', 'Lindström Bygg AB'], ['Skick', 'Bra skick'], ['Totalt', '18 600 kr']].map(([k, v], i) => (
                      <p key={k} className={i ? 'mt-[2cqw]' : ''}><span className="font-medium">{k}:</span> {v}</p>
                    ))}
                  </div>
                  <div className="mt-[5cqw] rounded-[3cqw] bg-blue-600 py-[3.5cqw] text-[4.4cqw] font-semibold text-white">Tillbaka till maskinsidan</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
