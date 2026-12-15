import type { Viewport } from 'next';

// The logged-in app is used like a native app on phones, so zoom stays locked there and iOS
// does not zoom into small form fields. Public pages keep pinch-zoom (WCAG 1.4.4), which is
// why the root layout does not set maximumScale.
export const appViewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};
