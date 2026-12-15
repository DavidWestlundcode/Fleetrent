import { AppInitializer } from '@/components/AppInitializer';
import { appViewport } from '@/lib/viewport';

export const viewport = appViewport;

export default function QrLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppInitializer />
      {children}
    </>
  );
}
