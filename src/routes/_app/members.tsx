import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Badge } from '@project/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@project/components/ui/table';
import { setBanned, setRole } from '../../lib/portal.functions';
import { formatDate, logQuery, meQuery, membersQuery, RANK, ROLE_LIST } from '../../lib/queries';

export const Route = createFileRoute('/_app/members')({
  head: () => ({ meta: [{ title: 'Members' }] }),
  loader: ({ context }) => Promise.all([context.queryClient.query(membersQuery), context.queryClient.query(logQuery)]),
  component: Members,
});

type Member = Awaited<ReturnType<typeof membersQuery.queryFn & {}>>[number];

function Members() {
  const { data: me } = useSuspenseQuery(meQuery);
  const { data: members } = useSuspenseQuery(membersQuery);
  const [q, setQ] = useState('');
  const myRank = RANK[me!.role] ?? 0;
  const shown = members.filter(m =>
    `${m.username} ${m.firstName} ${m.lastName}`.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold">Members</h1>
      <Input placeholder="Search members…" value={q} onChange={e => setQ(e.target.value)} />
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow><TableHead>Member</TableHead><TableHead>Role</TableHead><TableHead>Status</TableHead><TableHead /></TableRow>
          </TableHeader>
          <TableBody>
            {shown.map(m => <MemberRow key={m.id} m={m} myRank={myRank} isMe={m.id === me!.id} />)}
          </TableBody>
        </Table>
      </div>
      <ModLog />
    </div>
  );
}

function ModLog() {
  const { data: log } = useSuspenseQuery(logQuery);
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">Moderation log</h2>
      {log.length === 0 && <p className="text-sm text-muted-foreground">No actions yet.</p>}
      <ul className="divide-y rounded-2xl border bg-card">
        {log.map(l => (
          <li key={l.id} className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm">
            <Badge variant={l.action === 'Ban' ? 'destructive' : 'secondary'}>{l.action}</Badge>
            <span>@{l.actor} → @{l.target}</span>
            {l.details && <span className="text-muted-foreground">· {l.details}</span>}
            <span className="ml-auto text-xs text-muted-foreground">{formatDate(l.createdAt)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MemberRow({ m, myRank, isMe }: { m: Member; myRank: number; isMe: boolean }) {
  const qc = useQueryClient();
  const manageable = !isMe && (RANK[m.role] ?? 0) < myRank;
  const onError = (e: Error) => toast.error(e.message);
  const onSuccess = () => Promise.all([qc.invalidateQueries({ queryKey: ['profiles'] }), qc.invalidateQueries({ queryKey: ['moderationLog'] })]);
  const role = useMutation({ mutationFn: (r: string) => setRole({ data: { id: m.id, role: r as never } }), onSuccess, onError });
  const ban = useMutation({ mutationFn: (b: boolean) => setBanned({ data: { id: m.id, banned: b } }), onSuccess, onError });
  const shownRole = role.isPending ? role.variables : m.role;
  return (
    <TableRow>
      <TableCell>
        <div className="font-medium">@{m.username}</div>
        <div className="text-xs text-muted-foreground">{m.firstName} {m.lastName}</div>
      </TableCell>
      <TableCell>
        {manageable ? (
          <Select value={shownRole} onValueChange={v => role.mutate(v)}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              {ROLE_LIST.filter(r => RANK[r] < myRank).map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectContent>
          </Select>
        ) : <span className="text-sm">{m.role}</span>}
      </TableCell>
      <TableCell>{m.banned ? <Badge variant="destructive">Banned</Badge> : <Badge variant="secondary">Active</Badge>}</TableCell>
      <TableCell className="text-right">
        {manageable && (
          <Button size="sm" variant={m.banned ? 'outline' : 'destructive'} disabled={ban.isPending} onClick={() => ban.mutate(!m.banned)}>
            {m.banned ? 'Unban' : 'Ban'}
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}
