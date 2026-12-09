import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Trash2, Video } from 'lucide-react';
import { useUpload } from 'zitejs/upload';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { deleteNews, postNews } from '../../lib/portal.functions';
import { formatDate, meQuery, newsQuery, RANK } from '../../lib/queries';

export const Route = createFileRoute('/_app/news')({
  head: () => ({ meta: [{ title: 'News' }] }),
  loader: ({ context }) => context.queryClient.query(newsQuery),
  component: News,
});

function News() {
  const { data: me } = useSuspenseQuery(meQuery);
  const { data: items } = useSuspenseQuery(newsQuery);
  const [q, setQ] = useState('');
  const isAdmin = (RANK[me!.role] ?? 0) >= RANK.Administrator;
  const canPost = me!.role === 'Journalist' || me!.role === 'Association President';
  const shown = items.filter(n => (n.title + n.body).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold">News</h1>
      {canPost && <NewsComposer />}
      <Input placeholder="Search news…" value={q} onChange={e => setQ(e.target.value)} />
      {shown.length === 0 && <p className="py-10 text-center text-muted-foreground">No news yet.</p>}
      {shown.map(n => (
        <article key={n.id} className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          {n.videoUrl && <video src={n.videoUrl} controls className="aspect-video w-full bg-black" />}
          <div className="p-5">
            <div className="flex items-start gap-3">
              <h2 className="flex-1 text-2xl font-bold">{n.title}</h2>
              {(n.mine || isAdmin) && <DeleteNews id={n.id} />}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">By @{n.authorUsername} · {formatDate(n.createdAt)}</p>
            {n.body && <p className="mt-3 whitespace-pre-wrap leading-relaxed">{n.body}</p>}
          </div>
        </article>
      ))}
    </div>
  );
}

function DeleteNews({ id }: { id: string }) {
  const qc = useQueryClient();
  const del = useMutation({
    mutationFn: () => deleteNews({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['news'] }),
    onError: e => toast.error(e.message),
  });
  return (
    <Button size="icon" variant="ghost" disabled={del.isPending} onClick={() => del.mutate()} aria-label="Delete">
      <Trash2 className="h-4 w-4" />
    </Button>
  );
}

function NewsComposer() {
  const qc = useQueryClient();
  const { upload, isUploading } = useUpload();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [videoUrl, setVideoUrl] = useState<string>();
  const post = useMutation({
    mutationFn: () => postNews({ data: { title, body, videoUrl } }),
    onSuccess: async () => {
      setTitle('');
      setBody('');
      setVideoUrl(undefined);
      toast.success('Published');
      await qc.invalidateQueries({ queryKey: ['news'] });
    },
    onError: e => toast.error(e.message),
  });
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setVideoUrl((await upload(file)).url);
    } catch {
      toast.error('Video upload failed');
    }
  };
  return (
    <div className="space-y-3 rounded-2xl border-2 border-dashed border-primary/30 bg-card p-5">
      <h2 className="font-bold">Publish news</h2>
      <Input placeholder="Headline" value={title} onChange={e => setTitle(e.target.value)} maxLength={160} />
      <Textarea placeholder="Write your article…" rows={6} value={body} onChange={e => setBody(e.target.value)} />
      {videoUrl && <video src={videoUrl} controls className="aspect-video w-full rounded-lg bg-black" />}
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">
          <Video className="h-4 w-4" />
          {isUploading ? 'Uploading…' : videoUrl ? 'Replace video' : 'Record or add video'}
          <input type="file" accept="video/*" capture="user" className="hidden" onChange={onFile} disabled={isUploading} />
        </label>
        <Button
          className="ml-auto"
          disabled={!title.trim() || (!body.trim() && !videoUrl) || post.isPending || isUploading}
          onClick={() => post.mutate()}
        >
          {post.isPending ? 'Publishing…' : 'Publish'}
        </Button>
      </div>
    </div>
  );
}
