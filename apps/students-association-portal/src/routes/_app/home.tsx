import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Badge } from '@project/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { deleteNotification, postNotification } from '../../lib/portal.functions';
import { formatDate, meQuery, notificationsQuery, RANK } from '../../lib/queries';

export const Route = createFileRoute('/_app/home')({
  head: () => ({ meta: [{ title: 'Notifications' }] }),
  loader: ({ context }) => context.queryClient.query(notificationsQuery),
  component: Home,
});

function Home() {
  const { data: me } = useSuspenseQuery(meQuery);
  const { data: items } = useSuspenseQuery(notificationsQuery);
  const [q, setQ] = useState('');
  const isAdmin = (RANK[me!.role] ?? 0) >= RANK.Administrator;
  const canPost = isAdmin || me!.role === 'Liaison';
  const shown = items.filter(n => (n.title + n.body).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold">Notifications</h1>
      {canPost && <Composer liaisonOnly={!isAdmin} />}
      <Input placeholder="Search notifications…" value={q} onChange={e => setQ(e.target.value)} />
      {shown.length === 0 && <p className="py-10 text-center text-muted-foreground">No notifications yet.</p>}
      {shown.map(n => (
        <article key={n.id} className="rounded-2xl border bg-card p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <Badge variant={n.category === 'General' ? 'secondary' : 'default'}>{n.category}</Badge>
              <h2 className="mt-2 text-xl font-bold">{n.title}</h2>
            </div>
            {(n.mine || isAdmin) && <DeleteBtn id={n.id} />}
          </div>
          <p className="mt-2 whitespace-pre-wrap text-foreground/90">{n.body}</p>
          <p className="mt-3 text-xs text-muted-foreground">@{n.authorUsername} · {formatDate(n.createdAt)}</p>
        </article>
      ))}
    </div>
  );
}

function DeleteBtn({ id }: { id: string }) {
  const qc = useQueryClient();
  const del = useMutation({
    mutationFn: () => deleteNotification({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
    onError: e => toast.error(e.message),
  });
  return (
    <Button size="icon" variant="ghost" disabled={del.isPending} onClick={() => del.mutate()} aria-label="Delete">
      <Trash2 className="h-4 w-4" />
    </Button>
  );
}

function Composer({ liaisonOnly }: { liaisonOnly: boolean }) {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<'General' | 'Staff-Student Relations'>(
    liaisonOnly ? 'Staff-Student Relations' : 'General',
  );
  const post = useMutation({
    mutationFn: () => postNotification({ data: { title, body, category } }),
    onSuccess: async () => {
      setTitle('');
      setBody('');
      toast.success('Notification posted');
      await qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: e => toast.error(e.message),
  });
  return (
    <div className="space-y-3 rounded-2xl border-2 border-dashed border-primary/30 bg-card p-5">
      <h2 className="font-bold">Post a notification</h2>
      <Input placeholder="Title" value={title} onChange={e => setTitle(e.target.value)} maxLength={120} />
      <Textarea placeholder="Write the paragraph…" rows={4} value={body} onChange={e => setBody(e.target.value)} />
      <div className="flex flex-wrap items-center gap-3">
        {!liaisonOnly && (
          <Select value={category} onValueChange={v => setCategory(v as typeof category)}>
            <SelectTrigger className="w-60"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="General">General</SelectItem>
              <SelectItem value="Staff-Student Relations">Staff-Student Relations</SelectItem>
            </SelectContent>
          </Select>
        )}
        <Button className="ml-auto" disabled={!title.trim() || !body.trim() || post.isPending} onClick={() => post.mutate()}>
          {post.isPending ? 'Posting…' : 'Post'}
        </Button>
      </div>
    </div>
  );
}
