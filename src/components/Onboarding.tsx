import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { DatePicker } from '@project/components/ui/date-picker';
import { LOGO_URL } from '../lib/brand';
import { createProfile } from '../lib/portal.functions';

export function Onboarding() {
  const qc = useQueryClient();
  const [f, setF] = useState({ username: '', firstName: '', lastName: '' });
  const [birth, setBirth] = useState<Date | undefined>();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: () =>
      createProfile({ data: { ...f, birthdate: birth ? format(birth, 'yyyy-MM-dd') : '' } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profiles'] }),
    onError: e => toast.error(e.message),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!/^[a-zA-Z0-9_.]{3,24}$/.test(f.username)) errs.username = '3–24 letters, numbers, _ or .';
    if (!f.firstName.trim()) errs.firstName = 'Required';
    if (!f.lastName.trim()) errs.lastName = 'Required';
    if (!birth) errs.birth = 'Required';
    setErrors(errs);
    if (!Object.keys(errs).length) save.mutate();
  };

  const field = (key: 'username' | 'firstName' | 'lastName', label: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={key}>{label}</Label>
      <Input id={key} value={f[key]} onChange={e => setF({ ...f, [key]: e.target.value })} />
      {errors[key] && <p className="text-sm text-destructive">{errors[key]}</p>}
    </div>
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <form onSubmit={submit} className="w-full max-w-md space-y-5 rounded-2xl border bg-card p-8 shadow-sm">
        <img src={LOGO_URL} alt="" className="mx-auto h-20 w-20 rounded-full border" />
        <div className="text-center">
          <h1 className="font-brand text-2xl font-bold">Create your profile</h1>
          <p className="text-sm text-muted-foreground">The portal is for students aged 10 to 17.</p>
        </div>
        {field('username', 'Username')}
        <div className="grid grid-cols-2 gap-3">
          {field('firstName', 'First name')}
          {field('lastName', 'Last name')}
        </div>
        <div className="space-y-1.5">
          <Label>Birthdate</Label>
          <DatePicker value={birth} onChange={setBirth} />
          {errors.birth && <p className="text-sm text-destructive">{errors.birth}</p>}
        </div>
        <Button type="submit" className="w-full" disabled={save.isPending}>
          {save.isPending ? 'Creating…' : 'Join the portal'}
        </Button>
      </form>
    </div>
  );
}
