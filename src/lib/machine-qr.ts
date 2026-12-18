import { SITE_URL } from '@/lib/seo';

/**
 * What a machine's QR label encodes. Always the production address, so a label printed from a
 * preview deploy, from localhost or from a page opened with extra query parameters still opens
 * the right page when a phone scans it. Same rule as the tool labels (toolQrUrl).
 */
export function machineQrUrl(machineId: string) {
  return `${SITE_URL}/qr/${machineId}`;
}
