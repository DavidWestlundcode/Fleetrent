export interface CustomerCase {
  slug: string;
  name: string;
  logo: string;
  industry: string;
  /** Used as the meta description and the intro under the H1. */
  summary: string;
  highlights: string[];
  /** `link` is shown last in the section, as its own sentence after `text`. */
  sections: { heading: string; paragraphs: string[]; link?: { text: string; label: string; href: string } }[];
  related: { href: string; title: string; desc: string }[];
  /** The closing line and where "Boka demo" goes. Differs between rental and tool customers. */
  cta: { text: string; href: string };
  /** Date the case text last changed — used as lastmod in the sitemap. */
  lastModified: string;
}

// Only describe workflows the customer actually uses and features that exist. No quotes,
// time savings or results unless the customer has confirmed them in writing.
export const CUSTOMER_CASES: CustomerCase[] = [
  {
    slug: 'wts-machinery-solutions',
    name: 'WTS Machinery Solutions',
    logo: '/wts-logo.png',
    industry: 'Totalleverantör inom materialhantering',
    summary: 'Så använder WTS Machinery Solutions FleetOS för sin maskinuthyrning – från maskinregister och order till avtalshyra och fakturaunderlag i Fortnox.',
    highlights: [
      'Maskinflotta och kunder hämtas automatiskt från Serviceprotokoll',
      'Ordrar och delfakturor skickas till Fortnox',
      'Avtalshyra med månadsvisa delfakturor för långtidskontrakt',
    ],
    sections: [
      {
        heading: 'Om WTS Machinery Solutions',
        paragraphs: [
          'WTS Machinery Solutions är en totalleverantör inom materialhantering. Uthyrningen omfattar både kortare hyror och långtidskontrakt, med kunder som ofta har flera anläggningar.',
        ],
        link: {
          text: 'WTS Academy, som är en del av WTS, utbildar också truckförare.',
          label: 'Se priser för truckutbildning i Mälardalen',
          href: '/truckutbildning',
        },
      },
      {
        heading: 'Så används FleetOS',
        paragraphs: [
          'WTS använder FleetOS för hela uthyrningsflödet: maskinregister, uthyrningsordrar, kunder, hyresavtal och fakturaunderlag. Varje maskin har ett maskinkort med status, tekniska data och historik, så att det går att se vilka maskiner som är uthyrda, till vem och när de ska tillbaka utan att leta i separata Excel-filer.',
          'Ordrarna kopplas till kundens anläggning och beställare, och när en order är klar för fakturering skickas den till Fortnox med hyresrader, tillägg och artikelnummer.',
        ],
      },
      {
        heading: 'Avtalshyra för långtidskontrakt',
        paragraphs: [
          'För kunder med långtidskontrakt använder WTS avtalshyra. FleetOS skapar då automatiskt en delfaktura för varje aktiv avtalsorder i slutet av månaden. Delfakturorna granskas i FleetOS och skickas sedan till Fortnox, så att ekonomi behåller kontrollen över vad som faktureras.',
        ],
      },
      {
        heading: 'Integration med Serviceprotokoll',
        paragraphs: [
          'WTS använder Serviceprotokoll för service, och FleetOS hämtar maskiner och kunder därifrån automatiskt. Tekniska data, kunder, anläggningar och kontaktpersoner behöver därför inte föras in två gånger eller underhållas i två register.',
        ],
      },
      {
        heading: 'Uppföljning',
        paragraphs: [
          'I FleetOS kan WTS följa intäkter per maskin, kund och uthyrning, vilket ger underlag för beslut om flottan.',
        ],
      },
    ],
    related: [
      { href: '/uthyrning/truckar', title: 'Uthyrningssystem för truckar', desc: 'Avtalshyra, tekniska data och tillbehörskontroll' },
      { href: '/integrationer/fortnox', title: 'Fortnox-integration', desc: 'Vad som skickas till Fortnox och hur' },
      { href: '/integrationer/serviceprotokoll', title: 'Serviceprotokoll-integration', desc: 'Vad som hämtas och hur ofta' },
      { href: '/funktioner', title: 'Alla funktioner', desc: 'Från maskinregister till lönsamhet per maskin' },
    ],
    cta: { text: 'Vill ni se hur samma flöde fungerar för er maskinuthyrning?', href: '/kom-igang' },
    lastModified: '2026-12-25',
  },
  {
    slug: 'strandcon',
    name: 'Strandcon',
    logo: '/strandcon-logo.png',
    industry: 'Rivning och sanering',
    summary: 'Rivningsföretaget Strandcon använder FleetOS Verktyg för att se var verktygen finns, vem som har dem och vilket projekt de används på.',
    highlights: [
      'QR-etiketter med Strandcons egna verktygsnummer',
      'Varje uttag visar vem som har verktyget och på vilket projekt',
      'Förråd, servicebilar och förbrukningsmaterial i samma system',
    ],
    sections: [
      {
        heading: 'Om Strandcon',
        paragraphs: [
          'Strandcon AB är ett rivningsföretag med bas i Tyresö som arbetar i hela Stockholmsregionen. De river, demonterar selektivt och sanerar åt företag, fastighetsägare och projektorganisationer, och tar hand om material som kan återvinnas.',
          'Det är arbete som kräver mycket utrustning. Sågar, borrmaskiner och andra verktyg flyttas hela tiden mellan förrådet, servicebilarna och projekten.',
        ],
      },
      {
        heading: 'Vem har verktyget?',
        paragraphs: [
          'Strandcon hyr inte ut maskiner. De ville ha koll på sina egna: vilka verktyg som är ute, vem som har dem och på vilket projekt. Ibland går ett verktyg direkt från en kollega till en annan utan att passera förrådet, och även det behövde synas.',
          'FleetOS var från början ett system för maskinuthyrning. Strandcons önskemål blev starten på FleetOS Verktyg, som i dag är en egen del av samma system.',
        ],
      },
      {
        heading: 'Skanna, välj projekt, klart',
        paragraphs: [
          'Varje verktyg får en QR-etikett med det nummer Strandcon själva använder. Den som behöver verktyget skannar etiketten med mobilkameran och väljer projekt. Ingen app behöver installeras, och förrådet kan också lämna ut åt andra från datorn.',
          'Ska verktyget vidare till en kollega lämnas det över direkt i mobilen. Då står det på rätt person, även när det aldrig har varit tillbaka i förrådet.',
        ],
      },
      {
        heading: 'Servicebilar och förbrukningsmaterial',
        paragraphs: [
          'Strandcon ville att verktygen skulle höra till bilen, inte till den som råkar köra den. I FleetOS Verktyg har varje servicebil en förare som ansvarar för det som ligger i den. Byter bilen förare ligger verktygen kvar, och ansvaret går över till den nya föraren.',
          'Sågblad, borrar och annat som tar slut har ett eget lagersaldo och en beställningsgräns. Uttagen registreras per projekt, så att det går att se vad som har gått åt och när det är dags att beställa nytt.',
        ],
      },
      {
        heading: 'Överblick för ledningen',
        paragraphs: [
          'Ledningen ser allt på ett ställe: vad som finns i förrådet, vad som ligger i bilarna och vad som är ute på projekt. Varje verktyg har en egen historik med uttag, överlämningar och returer, och skador som rapporteras från mobilen syns tills de är åtgärdade.',
        ],
        link: {
          text: 'Samma system finns för andra företag som vill ha koll på sina verktyg.',
          label: 'Läs mer om FleetOS Verktyg',
          href: '/verktygshantering',
        },
      },
    ],
    related: [
      { href: '/verktygshantering', title: 'Verktygshantering med QR-etiketter', desc: 'Alla funktioner i FleetOS Verktyg' },
      { href: '/mallar/inventarielista-verktyg', title: 'Excel-mall för verktyg', desc: 'Gratis inventarielista som går att importera' },
    ],
    cta: { text: 'Vill ni också veta var verktygen finns och vem som har dem?', href: '/kom-igang?produkt=verktyg' },
    lastModified: '2026-12-28',
  },
];
