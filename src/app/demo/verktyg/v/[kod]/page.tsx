'use client';

import { useParams } from 'next/navigation';
import { MobileTool } from '../../_components/Mobile';

// What a scanned QR label opens: /demo/verktyg/v/SC-042
export default function ToolScanPage() {
  const { kod } = useParams<{ kod: string }>();
  return <MobileTool key={kod} code={kod} />;
}
