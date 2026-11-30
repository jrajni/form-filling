'use client';

import { Button } from '@mantine/core';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from '@/features/auth/actions';

export function SiteHeader() {
  const pathname = usePathname();
  const workspace = pathname?.split('/')[1];
  const showSignOut = workspace === 'researcher' || workspace === 'patient';

  return (
    <header className="site-header">
      <div className="frame header-content">
        <Link className="brand" href="/">PhysioResearch</Link>
        {showSignOut && (
          <form action={signOut}>
            <Button color="teal" variant="outline" size="sm" type="submit">Sign out</Button>
          </form>
        )}
      </div>
    </header>
  );
}
