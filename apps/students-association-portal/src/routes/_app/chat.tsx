import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Send, Trash2 } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { cn } from '@project/components/lib/utils';
import { deleteChat, listChat, sendChat } from '../../lib/portal.functions';
import { formatDate, meQuery, RANK } from '../../lib/queries';

const chatQuery = queryOptions({ queryKey: ['chat'], queryFn: () => listChat(), refetchInterval: 4000 });

export const Route = createFileRoute('/_app/chat')({
  head: () => ({ meta: [{ title: 'Chat' }] }),
  loader: ({ context }) => context.queryClient.query(chatQuery),
  component: Chat,
});

function Chat() {
  const { data: me } = useSuspenseQuery(meQuery);
  const { data: messages } = useSuspenseQuery(chatQuery);
  const isAdmin = (RANK[me!.role] ?? 0) >= RANK.Administrator;
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);
  return (
    <div className="flex h-[calc(100vh-11rem)] flex-col rounded-2xl border bg-card shadow-sm">
      <div className="border-b px-5 py-3">
        <h1 className="font-brand text-xl font-bold">Association Chat</h1>
        <p className="text-xs text-muted-foreground">Everyone in the portal can see this chat. Be kind.</p>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && <p className="py-10 text-center text-muted-foreground">Say hi to start the conversation!</p>}
        {messages.map(m => (
          <div key={m.id} className={cn('group flex flex-col', m.mine ? 'items-end' : 'items-start')}>
            <span className="mb-0.5 text-xs text-muted-foreground">
              @{m.username}{m.role !== 'Student' && <span className="text-primary"> · {m.role}</span>} · {formatDate(m.createdAt)}
            </span>
            <div className="flex items-center gap-1">
              {(m.mine || isAdmin) && <DeleteMsg id={m.id} />}
              <div className={cn('max-w-md whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm', m.mine ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                {m.body}
              </div>
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      <Composer />
    </div>
  );
}

function DeleteMsg({ id }: { id: string }) {
  const qc = useQueryClient();
  const del = useMutation({
    mutationFn: () => deleteChat({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['chat'] }),
    onError: e => toast.error(e.message),
  });
  return (
    <Button size="icon" variant="ghost" className="h-7 w-7 opacity-0 group-hover:opacity-100" onClick={() => del.mutate()} aria-label="Delete message">
      <Trash2 className="h-3.5 w-3.5" />
    </Button>
  );
}

function Composer() {
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const send = useMutation({
    mutationFn: () => sendChat({ data: { body: text } }),
    onSuccess: async () => {
      setText('');
      await qc.invalidateQueries({ queryKey: ['chat'] });
    },
    onError: e => toast.error(e.message),
  });
  return (
    <form
      className="flex gap-2 border-t p-3"
      onSubmit={e => {
        e.preventDefault();
        if (text.trim() && !send.isPending) send.mutate();
      }}
    >
      <Input value={text} onChange={e => setText(e.target.value)} placeholder="Type a message…" maxLength={1000} />
      <Button type="submit" disabled={!text.trim() || send.isPending} aria-label="Send">
        <Send className="h-4 w-4" />
      </Button>
    </form>
  );
}
