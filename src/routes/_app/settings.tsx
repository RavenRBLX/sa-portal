import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Crown, LogOut } from 'lucide-react';
import { logout } from 'zitejs/auth';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { claimPresident, updateMyName } from '../../lib/portal.functions';
import { meQuery } from '../../lib/queries';

export const Route = createFileRoute('/_app/settings')({
  head: () => ({ meta: [{ title: 'Settings' }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { data: me } = useSuspenseQuery(meQuery);
  const p = me!;
  const rows = [
    ['Username', `@${p.username}`],
    ['Name', `${p.firstName} ${p.lastName}`],
    ['Birthdate', p.birthdate],
    ['Role', p.role],
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold">Settings</h1>
      <div className="divide-y rounded-2xl border bg-card shadow-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between px-5 py-3 text-sm">
            <span className="text-muted-foreground">{k}</span>
            <span className="font-medium">{v}</span>
          </div>
        ))}
      </div>
      <EditName first={p.firstName} last={p.lastName} />
      {p.role !== 'Association President' && <PresidentCode />}
      <Button variant="outline" onClick={() => logout()}>
        <LogOut className="mr-2 h-4 w-4" /> Sign out
      </Button>
    </div>
  );
}

function PresidentCode() {
  const qc = useQueryClient();
  const [code, setCode] = useState('');
  const claim = useMutation({
    mutationFn: () => claimPresident({ data: { code } }),
    onSuccess: async () => {
      toast.success('You are now the Association President');
      setCode('');
      await qc.invalidateQueries({ queryKey: ['profiles'] });
    },
    onError: e => toast.error(e.message),
  });
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="flex items-center gap-2 font-bold"><Crown className="h-5 w-5 text-primary" /> Role code</div>
      <p className="mt-1 text-sm text-muted-foreground">Have a role code? Enter it here.</p>
      <div className="mt-3 flex gap-2">
        <Input type="password" inputMode="numeric" value={code} onChange={e => setCode(e.target.value)} placeholder="Code" className="max-w-40" />
        <Button disabled={!code || claim.isPending} onClick={() => claim.mutate()}>Unlock</Button>
      </div>
    </div>
  );
}

function EditName({ first, last }: { first: string; last: string }) {
  const qc = useQueryClient();
  const [f, setF] = useState(first);
  const [l, setL] = useState(last);
  const save = useMutation({
    mutationFn: () => updateMyName({ data: { firstName: f, lastName: l } }),
    onSuccess: async () => {
      toast.success('Name updated');
      await qc.invalidateQueries({ queryKey: ['profiles'] });
    },
    onError: e => toast.error(e.message),
  });
  const changed = f.trim() !== first || l.trim() !== last;
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="font-bold">Your name</div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Input value={f} onChange={e => setF(e.target.value)} placeholder="First name" className="max-w-48" />
        <Input value={l} onChange={e => setL(e.target.value)} placeholder="Last name" className="max-w-48" />
        <Button disabled={!changed || !f.trim() || !l.trim() || save.isPending} onClick={() => save.mutate()}>Save</Button>
      </div>
    </div>
  );
}
