'use client';

import Link from 'next/link';
import { KudoBrandLogo } from '@/app/components/KudoBrandLogo';

export function AppShell({ children }: { children: React.ReactNode }) {
  function handleHomeClick(event: React.MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    window.location.assign('/');
  }

  return (
    <>
      <nav className="app-shell-nav">
        <div className="app-shell-nav-inner">
          <Link href="/" prefetch={false} onClick={handleHomeClick} className="app-shell-brand">
            <KudoBrandLogo iconSize={22} fontSize="1.25rem" />
          </Link>
        </div>
      </nav>
      <main className="container app-shell-main">
        {children}
      </main>
    </>
  );
}
