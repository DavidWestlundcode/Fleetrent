import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import PublicLayout from '@/components/layout/PublicLayout';

export const revalidate = 86400;

export const metadata: Metadata = pageMetadata({
  path: '/integritetspolicy',
  title: 'Integritetspolicy',
  description: 'FleetOS integritetspolicy: hur vi behandlar personuppgifter, dina rättigheter och hur du kontaktar oss om din data.',
});

export default function IntegritetspolicyPage() {
  return (
    <PublicLayout title="Integritetspolicy" narrow breadcrumbs={[{ name: 'Integritetspolicy', path: '/integritetspolicy' }]}>
      <p className="text-sm text-slate-400 mb-8">Senast uppdaterad: december 2026</p>

      <h2 className="text-lg font-semibold text-slate-900 mt-8 mb-3">1. Personuppgiftsansvarig</h2>
      <p className="mb-4">DSE ENTERPRISE AB är personuppgiftsansvarig för behandlingen av dina personuppgifter i samband med användning av FleetOS.</p>

      <h2 className="text-lg font-semibold text-slate-900 mt-8 mb-3">2. Vilka uppgifter samlar vi in?</h2>
      <p className="mb-4">Vi samlar in uppgifter som du själv lämnar vid registrering och användning av tjänsten, exempelvis namn, e-postadress, företagsnamn och organisationsnummer. Vi samlar även in teknisk data som IP-adress och användarbeteende i syfte att förbättra tjänsten.</p>
      <p className="mb-4">När du begär offert på truckutbildning lämnar du företag, kontaktperson, ort, antal deltagare, e-post eller telefon och det du själv väljer att skriva om behovet. Vi använder uppgifterna för att svara, ta fram en offert och planera utbildningen. Vi behöver inga personuppgifter om deltagarna i formuläret.</p>
      <p className="mb-4">När du skickar formuläret för demo, kontakt eller offert på truckutbildning får vi också veta varifrån du kom till webbplatsen (till exempel en sökmotor, en annons eller en länk på en annan sajt), vilken sida du kom in på och vilken sida du läste före formuläret. Uppgiften finns bara i webbläsarens minne medan du är på webbplatsen, utan cookies, och skickas till oss först tillsammans med formuläret. Vi använder den för att förstå vilka sidor som leder till förfrågningar.</p>

      <h2 className="text-lg font-semibold text-slate-900 mt-8 mb-3">3. Hur använder vi uppgifterna?</h2>
      <p className="mb-4">Uppgifterna används för att tillhandahålla och förbättra tjänsten, hantera ditt konto, skicka relevanta meddelanden samt uppfylla rättsliga skyldigheter.</p>

      <h2 className="text-lg font-semibold text-slate-900 mt-8 mb-3">4. Laglig grund</h2>
      <p className="mb-4">Behandlingen sker med stöd av avtalsuppfyllelse (när du är kund), berättigat intresse (förbättring av tjänsten) och rättslig förpliktelse (bokföring m.m.).</p>

      <h2 className="text-lg font-semibold text-slate-900 mt-8 mb-3">5. Dina rättigheter</h2>
      <p className="mb-4">Du har rätt att begära tillgång till, rättelse av och radering av dina personuppgifter. Du har även rätt att invända mot behandlingen och att begära dataportabilitet. Kontakta oss på <a href="mailto:david@fleetos.se,elias@fleetos.se" className="text-blue-600 hover:underline">david@fleetos.se & elias@fleetos.se</a> för att utöva dina rättigheter.</p>

      <h2 id="cookies" className="text-lg font-semibold text-slate-900 mt-8 mb-3 scroll-mt-28">6. Cookies</h2>
      <p className="mb-4"><strong className="font-semibold text-slate-900">Nödvändiga.</strong> Ditt cookieval sparas i webbläsaren så att vi inte frågar igen, i högst ett år. När du loggar in i FleetOS används cookies för inloggningen. De behövs för att tjänsten ska fungera och kräver inget samtycke.</p>
      <p className="mb-4"><strong className="font-semibold text-slate-900">Marknadsföring, bara med ditt samtycke.</strong> Om du godkänner använder vi på våra publika sidor Google Ads (Google Ireland Ltd) och Meta Pixel (Meta Platforms Ireland Ltd) för att mäta och anpassa våra annonser. De sätter cookies som <code className="text-[13px]">_gcl_au</code> och <code className="text-[13px]">_fbp</code>, som sparas i upp till 90 dagar. Uppgifterna kan föras över till USA, där Google och Meta omfattas av EU:s och USA:s ramverk för dataskydd (Data Privacy Framework). Inga marknadsföringscookies används inne i FleetOS-appen. När du skickar formuläret för demo eller för offert på truckutbildning registreras det som en konvertering hos Meta och Google Ads, utan dina formuläruppgifter. På sidan om truckutbildning registreras också klick på offertknapparna och att formuläret har påbörjats.</p>
      <p className="mb-4">Du kan ändra eller återkalla ditt samtycke när som helst via <strong className="font-semibold text-slate-900">Cookie-inställningar</strong> längst ned på sidan.</p>

      <h2 className="text-lg font-semibold text-slate-900 mt-8 mb-3">7. Kontakt</h2>
      <p className="mb-4">Frågor om vår behandling av personuppgifter skickas till <a href="mailto:david@fleetos.se,elias@fleetos.se" className="text-blue-600 hover:underline">david@fleetos.se & elias@fleetos.se</a>. Du har även rätt att lämna klagomål till Integritetsskyddsmyndigheten (IMY).</p>
    </PublicLayout>
  );
}
