import { createFileRoute, redirect } from '@tanstack/react-router';
import { loginWithRedirect } from 'zitejs/auth';
import { Button } from '@project/components/ui/button';
import { LOGO_URL } from '../lib/brand';
import { Bell, Newspaper, Shield } from 'lucide-react';

export const Route = createFileRoute('/')({
  head: () => ({ meta: [{ title: "Students' Association Portal" }] }),
  beforeLoad: ({ context }) => {
    if (context.user) throw redirect({ to: '/home' });
  },
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex max-w-5xl flex-col items-center px-6 py-24 text-center">
        <img src={LOGO_URL} alt="Students' Association logo" className="mb-8 h-40 w-40 rounded-full border shadow-md" />
        <h1 className="font-brand mt-6 text-5xl font-bold tracking-tight text-foreground sm:text-6xl">
          Students' Association <span className="text-primary">Portal</span>
        </h1>
        <p className="mt-5 max-w-xl text-lg text-muted-foreground">
          Notifications, news and videos from your Association, all in one place.
        </p>
        <div className="mt-8 flex gap-3">
          <Button size="lg" onClick={() => loginWithRedirect({ redirectUrl: '/home' })}>Sign up</Button>
          <Button size="lg" variant="outline" onClick={() => loginWithRedirect({ redirectUrl: '/home' })}>Sign in</Button>
        </div>
        <div className="mt-20 grid w-full gap-4 sm:grid-cols-3">
          {[
            { icon: Bell, t: 'Notifications', d: 'Announcements from the Association and staff liaisons.' },
            { icon: Newspaper, t: 'News', d: 'Articles and videos from student journalists.' },
            { icon: Shield, t: 'Safe by design', d: 'Members only, with roles and moderation.' },
          ].map(f => (
            <div key={f.t} className="rounded-2xl border bg-card p-6 text-left shadow-sm">
              <f.icon className="h-6 w-6 text-primary" />
              <h3 className="mt-3 font-bold">{f.t}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.d}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
