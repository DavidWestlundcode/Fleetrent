import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';

export const OG_SIZE = { width: 1200, height: 630 };

/** The social image layout: logo, a heading and one line under it. Used by the opengraph-image files. */
export async function renderOgImage({ title, subtitle }: { title: string; subtitle: string }) {
  const logo = await readFile(join(process.cwd(), 'public/logo.png'));
  const logoSrc = `data:image/png;base64,${logo.toString('base64')}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          background: 'linear-gradient(160deg, #0B1A33 0%, #060D1A 60%)',
          color: '#fff',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoSrc} width={84} height={56} alt="" />
          <div style={{ fontSize: 40, fontWeight: 700 }}>FleetOS</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.08, letterSpacing: -1.5, maxWidth: 1000 }}>
            {title}
          </div>
          <div style={{ fontSize: 30, color: '#94A3B8', marginTop: 28 }}>
            {subtitle}
          </div>
        </div>
        <div style={{ display: 'flex', fontSize: 26, color: '#60A5FA' }}>www.fleetos.se</div>
      </div>
    ),
    OG_SIZE,
  );
}
