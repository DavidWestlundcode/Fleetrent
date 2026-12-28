// The FleetOS Verktyg roles and what each one may do. Shown on the settings page and under
// Personal. This is the description only: the rules themselves are enforced in the database
// (verktyg_kan_hantera, verktyg_registrera, forbrukning_uttag) and in the API routes, so
// change them there first and then update the text here.

export const TOOL_ROLES = ['tekniker', 'forrad', 'admin'] as const;
export type ToolRole = (typeof TOOL_ROLES)[number];

export const ROLE_LABEL: Record<string, string> = {
  tekniker: 'Tekniker',
  forrad: 'Förråd',
  admin: 'Admin',
  saljare: 'Säljare',
  verkstad: 'Verkstad',
};

export const ROLE_HELP: Record<string, string> = {
  tekniker: 'Hanterar sina egna verktyg, i mobilen eller på datorn: tar ut, tar över, lämnar över, lämnar tillbaka och rapporterar skador.',
  forrad: 'Allt en tekniker kan, plus registrerar åt andra vid förrådsdisken, service, saknade verktyg, registret, servicebilar och lagersaldon.',
  admin: 'Allt ovan, plus inloggningar och roller.',
};

/** true = yes, false = no, a text = yes, with that limit. */
export type Allowed = boolean | string;
type PermissionRow = { text: string; allowed: Record<ToolRole, Allowed> };

const everyone = { tekniker: true, forrad: true, admin: true };
const managers = { tekniker: false, forrad: true, admin: true };
const adminOnly = { tekniker: false, forrad: false, admin: true };

export const PERMISSIONS: { group: string; rows: PermissionRow[] }[] = [
  {
    group: 'I vardagen',
    rows: [
      { text: 'Se alla verktyg, vem som har dem och historiken', allowed: everyone },
      { text: 'Ta ut verktyg och förbrukning till sig själv', allowed: everyone },
      { text: 'Ta över ett verktyg från en kollega', allowed: everyone },
      { text: 'Lämna över, byta projekt och lämna tillbaka', allowed: { tekniker: 'Egna', forrad: true, admin: true } },
      { text: 'Lägga verktyg i servicebil', allowed: { tekniker: 'Egen bil', forrad: true, admin: true } },
      { text: 'Rapportera skada', allowed: everyone },
    ],
  },
  {
    group: 'Förrådet',
    rows: [
      { text: 'Lämna ut och ta emot åt andra', allowed: managers },
      { text: 'Markera som saknad, skicka på service och stänga skador', allowed: managers },
      { text: 'Ändra lagersaldon', allowed: managers },
    ],
  },
  {
    group: 'Registret',
    rows: [
      { text: 'Lägga upp och ändra verktyg, projekt, servicebilar och personal', allowed: managers },
      { text: 'Skriva ut QR-etiketter', allowed: managers },
      { text: 'Ändra förråd och beställningsnotiser', allowed: managers },
    ],
  },
  {
    group: 'Företaget',
    rows: [
      { text: 'Skapa inloggningar och ändra roller', allowed: adminOnly },
      { text: 'Ändra företagsuppgifter och logga', allowed: adminOnly },
    ],
  },
];
