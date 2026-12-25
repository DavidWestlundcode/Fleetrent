import { OG_SIZE, renderOgImage } from '@/lib/og-image';

export const alt = 'FleetOS – uthyrningssystem för maskiner, truckar och liftar';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return renderOgImage({
    title: 'Uthyrningssystem för maskiner, truckar och liftar',
    subtitle: 'Order · Hyresavtal · QR-returer · Fakturaunderlag till Fortnox',
  });
}
