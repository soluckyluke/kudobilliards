'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export function AutoRefresher({ intervalSeconds = 5 }: { intervalSeconds?: number }) {
  const router = useRouter();

  useEffect(() => {
    const interval = setInterval(() => {
       // This triggers a Next.js server component re-render without a full page reload or flicker!
       router.refresh();
    }, intervalSeconds * 1000);

    return () => clearInterval(interval);
  }, [router, intervalSeconds]);

  return null; // Invisible component
}
