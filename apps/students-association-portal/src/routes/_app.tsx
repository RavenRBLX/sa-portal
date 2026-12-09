import { createFileRoute, Link, Outlet, redirect } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { loginHref } from 'zitejs/start';
import { logout } from 'zitejs/auth';
import { Bell, MessageCircle, Newspaper, Settings, Users, LogOut, Ban } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { meQuery, RANK } from '../lib/queries';
import { LOGO_URL } from '../lib/brand';
import { Onboarding } from '../components/Onboarding';

export const Route = createFileRoute('/_app')({
  ssr: 'data-only',
  beforeLoad: ({ context, location }) => {
    if (!context.user) throw redirect({ href: loginHref(location.href), reloadDocument: true });
    return { user: context.user };
  },
  loader: ({ context }) => context.queryClient.query(meQuery),
  component: AppShell,
});

function AppShell() {
  const { data: me } = useSuspenseQuery(meQuery);
  if (!me) return <Onboarding />;
  if (me.banned) return <Banned reason={me.banReason} />;
  const isAdmin = (RANK[me.role] ?? 0) >= RANK.Administrator;
  const links = [
    { to: '/home', label: 'Notifications', icon: Bell },
    { to: '/news', label: 'News', icon: Newspaper },
    { to: '/chat', label: 'Chat', icon: MessageCircle },
    ...(isAdmin ? [{ to: '/members', label: 'Members', icon: Users }] : []),
    { to: '/settings', label: 'Settings', icon: Settings },
  ] as const;
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center gap-2 px-4 py-3">
          <Link to="/home" className="mr-auto flex items-center gap-2">
            <img src={LOGO_URL} alt="Students' Association" className="h-9 w-9 rounded-full border" />
            <span className="font-brand text-lg font-bold text-primary">Students' Association</span>
          </Link>
          <span className="hidden text-sm text-muted-foreground sm:inline">@{me.username} · {me.role}</span>
        </div>
        <nav className="mx-auto flex max-w-4xl gap-1 overflow-x-auto px-2 pb-2">
          {links.map(l => (
            <Link
              key={l.to}
              to={l.to}
              className="flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted"
              activeProps={{ className: '!bg-primary !text-primary-foreground' }}
            >
              <l.icon className="h-4 w-4" /> {l.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}

function Banned({ reason }: { reason: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
        <Ban className="mx-auto h-10 w-10 text-destructive" />
        <h1 className="mt-4 text-2xl font-bold">Account banned</h1>
        <p className="mt-2 text-muted-foreground">{reason || 'This account no longer has access to the portal.'}</p>
        <Button variant="outline" className="mt-6" onClick={() => logout()}>
          <LogOut className="mr-2 h-4 w-4" /> Sign out
        </Button>
      </div>
    </div>
  );
}
