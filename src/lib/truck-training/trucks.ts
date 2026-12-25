import { getCourse, type CourseId } from './prices';

// Truck types a visitor can pick on /truckutbildning. Codes follow TLP 10. Truck types and courses
// are kept apart on purpose: a type such as B1 has no price of its own in the price list.
export const TRUCKS = [
  { id: 'a2', name: 'Ledstaplare', code: 'A2' },
  { id: 'a3', name: 'Låglyftande åktruck', code: 'A3' },
  { id: 'a4', name: 'Låglyftare', code: 'A4' },
  { id: 'b1', name: 'Motviktstruck', code: 'B1' },
  { id: 'b2', name: 'Höglyftande åkstaplare', code: 'B2' },
  { id: 'b3', name: 'Skjutstativtruck', code: 'B3' },
  { id: 'c', name: 'Specialtruck', code: 'C', hint: 'Containertruck, sidlastare och liknande' },
  { id: 'd1', name: 'Drag- eller flaktruck', code: 'D1' },
  { id: 'd2', name: 'Terminaldragtruck', code: 'D2' },
] as const;

export type Truck = (typeof TRUCKS)[number];
export type TruckId = Truck['id'];

/** Two choices without a code, for everyone who can't find their truck in the list. */
export const OTHER_CHOICES = [
  { id: 'annan', name: 'Annan trucktyp' },
  { id: 'osaker', name: 'Osäker – hjälp oss välja' },
] as const;

export type TruckChoice = TruckId | (typeof OTHER_CHOICES)[number]['id'];

export const TRUCK_CHOICES: readonly { id: TruckChoice; name: string; code?: string }[] = [...TRUCKS, ...OTHER_CHOICES];

/** "Motviktstruck (B1)" */
export function truckLabel(id: TruckChoice): string {
  const { name, code } = TRUCK_CHOICES.find((t) => t.id === id)!;
  return code ? `${name} (${code})` : name;
}

const list = new Intl.ListFormat('sv', { type: 'conjunction' });

/** Which courses in the price list cover the picked trucks. B is only sold together with A. */
export function coursesFor(trucks: readonly TruckChoice[]): CourseId[] {
  const has = (prefix: string) => trucks.some((t) => t !== 'annan' && t !== 'osaker' && t.startsWith(prefix));
  const ids: CourseId[] = [];
  if (has('b')) ids.push('ab');
  else if (has('a')) ids.push('a');
  if (has('c')) ids.push('c');
  if (has('d1')) ids.push('d1');
  if (has('d2')) ids.push('d2');
  return ids;
}

export type Guide = {
  /** Short advice for the current choices. */
  text: string;
  /** Text on the button to the form. */
  button: string;
  /** Courses the button fills in. Empty when the visitor already picked a course. */
  suggested: CourseId[];
};

/**
 * Advice under the truck picker. Suggests a course to ask about, never promises that a category
 * covers every truck type in it: what the driver may operate depends on the training itself.
 */
export function guideFor(trucks: readonly TruckChoice[], courses: readonly CourseId[]): Guide {
  const picked = TRUCKS.filter((t) => trucks.includes(t.id));
  const sentences: string[] = [];
  let suggested: CourseId[] = [];

  if (picked.length) sentences.push(`Ni har valt ${list.format(picked.map((t) => t.code))}.`);

  if (courses.includes('komplettering')) {
    sentences.push('Vad en komplettering omfattar beror på vilka trucktyper som redan finns på förarens intyg.');
  } else if (picked.length && !courses.includes('repetition')) {
    suggested = coursesFor(trucks);
    const names = list.format(suggested.map((id) => getCourse(id).short));
    const onlyB = suggested.includes('ab') && !picked.some((t) => t.id.startsWith('a'));
    if (suggested.length > 1) {
      sentences.push(`Be om pris på ${names}, så räknar vi på allt i samma offert.`);
    } else if (onlyB) {
      sentences.push('I prislistan ingår B i kursen A+B. Be om pris på den så stämmer vi av vilka moment förarna behöver.');
    } else {
      sentences.push(`Be om pris på ${names} så stämmer vi av vilka moment förarna behöver.`);
    }
  }
  if (courses.includes('repetition')) sentences.push('Repetition är för förare som redan har utbildningsintyg.');
  if (trucks.includes('annan')) sentences.push('Skriv i förfrågan vilken annan truck det gäller.');
  if (trucks.includes('osaker')) sentences.push('Skriv vad som står på truckarna eller vad de används till, så föreslår vi rätt utbildning.');

  if (courses.length) suggested = [];

  let button = 'Få offert';
  if (suggested.length) button = `Få offert på ${list.format(suggested.map((id) => getCourse(id).short))}`;
  else if (trucks.includes('osaker')) button = 'Få hjälp att välja';
  else if (trucks.length || courses.length) button = 'Få offert på era val';

  return {
    text: sentences.join(' ') || 'Inget valt än. Ni kan också gå direkt till offerten.',
    button,
    suggested,
  };
}
