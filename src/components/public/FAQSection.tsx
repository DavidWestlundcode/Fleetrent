import Link from 'next/link';
import { Plus } from 'lucide-react';
import JsonLd from '@/components/public/JsonLd';
import { faqJsonLd } from '@/lib/seo';
import { PLANS } from '@/lib/plans';
import s from '@/app/_home/home.module.css';

const plans = PLANS.map(plan =>
  `${plan.name} ${plan.price.toLocaleString('sv-SE')} kr (extra användare ${plan.extraUserPrice} kr)`
).join(', ');

const GROUPS: { title: string; faqs: { q: string; a: string }[] }[] = [
  {
    title: 'Komma igång',
    faqs: [
      { q: 'Hur lång tid tar det att komma igång?', a: 'Det beror på hur stor flottan är och var era maskiner finns i dag. Vi sätter upp kontot, hjälper er att lägga upp flottan och går igenom systemet med teamet. Finns maskinerna i Serviceprotokoll hämtas de automatiskt.' },
      { q: 'Vad händer med mina befintliga data i Excel?', a: 'Vi hjälper dig att flytta över befintliga uppgifter. Kontakta oss så sätter vi upp en import som passar er situation.' },
      { q: 'Fungerar det i mobilen?', a: 'Ja. FleetOS fungerar i webbläsaren på dator, surfplatta och mobil. QR-funktionen kräver bara en webbläsare.' },
    ],
  },
  {
    title: 'Teknik',
    faqs: [
      { q: 'Hur säker är datan?', a: 'All data lagras krypterad i EU-baserade datacenter (Supabase/AWS Irland). Vi följer GDPR.' },
      { q: 'Hur fungerar e-signeringen?', a: 'E-signering ingår i alla planer. Du skickar hyresavtalet direkt från FleetOS och kunden signerar digitalt via e-post. En rörlig kostnad tillkommer per skickat avtal. Kontakta oss för aktuell prislista.' },
    ],
  },
  {
    title: 'Avtal och priser',
    faqs: [
      { q: 'Kan jag bjuda in hela teamet?', a: 'Ja. Start har 2 användare, Basic 5 och Premium 10, och fler användare kan läggas till mot en månadskostnad per person. Varje användare får rollen admin, säljare eller verkstad.' },
      { q: 'Vad kostar abonnemang och extra användare?', a: `${plans}. Alla priser är per månad exkl. moms. Priset för extra användare gäller per person.` },
      { q: 'Kan jag byta plan?', a: 'Ja, kontakta oss så hjälper vi dig att uppgradera eller nedgradera när som helst.' },
      { q: 'Finns det en bindningstid?', a: 'Nej. Du betalar månad för månad och kan avsluta när du vill.' },
      { q: 'Ingår support?', a: 'Ja, support via e-post ingår i alla planer. Premium-kunder får prioriterad hantering.' },
    ],
  },
];

export default function FAQSection() {
  return (
    <section aria-labelledby="faq-heading" className={s.section}>
      <JsonLd data={faqJsonLd(GROUPS.flatMap((g) => g.faqs))} />
      <div className={`${s.wrap} ${s.faq}`}>
        <div>
          <h2 id="faq-heading" className={s.heading}>Vanliga frågor</h2>
          <p>Hittar du inte svaret? <Link href="/kontakt">Hör av dig</Link>, vi svarar normalt inom en arbetsdag.</p>
        </div>
        <div>
          {GROUPS.map(({ title, faqs }) => (
            <div key={title}>
              <h3>{title}</h3>
              {faqs.map(({ q, a }) => (
                <details key={q}>
                  <summary>{q}<Plus size={19} aria-hidden /></summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
