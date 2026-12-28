// The FleetOS Verktyg roles and what each one may do.
//
// Admin may do everything and a technician only handles their own tools. What Förråd may do is
// chosen per company by an admin, under Inställningar → Användare. The choices are stored in
// tool_role_permissions and enforced in the database (verktyg_far) and in the API routes, so
// add a new one there first and then here. Until something is chosen, FORRAD_DEFAULTS applies.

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
  forrad: 'Allt en tekniker kan, plus det ni låter förrådet göra, till exempel registrera åt andra. En admin väljer vad under Inställningar → Användare.',
  admin: 'Allt, även inloggningar, roller och vad förrådet får göra.',
};

/** What an admin can turn on and off for Förråd, and what applies until they do. */
export const FORRAD_DEFAULTS = {
  disk: true,
  avvikelser: true,
  lager: true,
  verktyg: true,
  projekt: true,
  bilar: true,
  personal: true,
  etiketter: true,
  installningar: true,
  inloggningar: false,
};
export type Permission = keyof typeof FORRAD_DEFAULTS;
export type ForradRules = Record<Permission, boolean>;

export const PERMISSION_KEYS = Object.keys(FORRAD_DEFAULTS) as Permission[];

/** The stored choices (only what differs from the defaults) as a complete set. */
export function forradRules(stored: unknown): ForradRules {
  const chosen = stored && typeof stored === 'object' ? (stored as Record<string, unknown>) : {};
  return Object.fromEntries(
    PERMISSION_KEYS.map((k) => [k, typeof chosen[k] === 'boolean' ? chosen[k] : FORRAD_DEFAULTS[k]]),
  ) as ForradRules;
}

export function may(role: string | null | undefined, superAdmin: boolean, forrad: ForradRules, what: Permission): boolean {
  if (superAdmin || role === 'admin') return true;
  if (role !== 'forrad') return false;
  // Logins are made on a person under Personal, so that choice is needed too.
  if (what === 'inloggningar') return forrad.inloggningar && forrad.personal;
  return forrad[what];
}

/** Everyone but an admin may only give, and change, these roles. */
export const NON_ADMIN_ROLES: readonly string[] = ['tekniker', 'forrad'];

type PermissionRow = {
  text: string;
  tekniker: boolean;
  /** A fixed answer, or the choice an admin makes for Förråd. */
  forrad: boolean | { key: Permission; limit?: string; needs?: Permission };
};

export const PERMISSIONS: { group: string; rows: PermissionRow[] }[] = [
  {
    group: 'I vardagen',
    rows: [
      { text: 'Se alla verktyg, vem som har dem och historiken', tekniker: true, forrad: true },
      { text: 'Ta ut verktyg och förbrukning till sig själv', tekniker: true, forrad: true },
      { text: 'Ta över ett verktyg från en kollega', tekniker: true, forrad: true },
      { text: 'Lämna över, byta projekt och lämna tillbaka egna verktyg', tekniker: true, forrad: true },
      { text: 'Lägga verktyg i sin egen servicebil', tekniker: true, forrad: true },
      { text: 'Rapportera skada', tekniker: true, forrad: true },
    ],
  },
  {
    group: 'Förrådet',
    rows: [
      { text: 'Lämna ut, ta emot och flytta verktyg åt andra', tekniker: false, forrad: { key: 'disk' } },
      { text: 'Markera som saknad, skicka på service och stänga skador', tekniker: false, forrad: { key: 'avvikelser' } },
      { text: 'Ändra förbrukningsartiklar och lagersaldon', tekniker: false, forrad: { key: 'lager' } },
    ],
  },
  {
    group: 'Registret',
    rows: [
      { text: 'Lägga upp och ändra verktyg', tekniker: false, forrad: { key: 'verktyg' } },
      { text: 'Lägga upp och ändra projekt', tekniker: false, forrad: { key: 'projekt' } },
      { text: 'Lägga upp och ändra servicebilar', tekniker: false, forrad: { key: 'bilar' } },
      { text: 'Lägga upp och ändra personal', tekniker: false, forrad: { key: 'personal' } },
      { text: 'Skriva ut QR-etiketter', tekniker: false, forrad: { key: 'etiketter' } },
      { text: 'Ändra förråd och beställningsnotiser', tekniker: false, forrad: { key: 'installningar' } },
    ],
  },
  {
    group: 'Företaget',
    rows: [
      { text: 'Skapa inloggningar och byta roll', tekniker: false, forrad: { key: 'inloggningar', limit: 'Inte för admins', needs: 'personal' } },
      { text: 'Ändra företagsuppgifter och logga', tekniker: false, forrad: false },
      { text: 'Bestämma vad förrådet får göra', tekniker: false, forrad: false },
    ],
  },
];
