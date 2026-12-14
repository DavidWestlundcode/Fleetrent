'use client';

import { useParams } from 'next/navigation';
import { MobileTool } from '@/components/verktyg/mobile/ToolPage';

export default function ScannedToolPage() {
  const { id } = useParams<{ id: string }>();
  return <MobileTool idOrNumber={id} />;
}
