import { OG_SIZE, renderOgImage } from '@/lib/og-image';

export const alt = 'Truckutbildning i Mälardalen för företag, truckkort A till D';
export const size = OG_SIZE;
export const contentType = 'image/png';

// The image renderer leaves too wide a gap after long words. Words joined by non-breaking spaces are
// set as one, with even spacing; an ordinary space is where the line may break.
const joined = (words: string) => words.replaceAll(' ', '\u00a0');

// No prices here: shared links keep an old image long after the price list has changed.
export default function Image() {
  return renderOgImage({
    title: `${joined('Truckutbildning i Mälardalen')} ${joined('för företag')}`,
    subtitle: joined('Truckkort A–D · I Västerås eller på er arbetsplats'),
  });
}
