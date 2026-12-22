import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { Lock } from 'lucide-react';
import { HexAvatar } from '@/components/brand/HexAvatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/lib/AuthContext';
import { addPostComment, listPostComments } from '@/lib/posts';
import { showToast } from '@/lib/toast';

/** `names` maps user ids to people we know; anyone else is shown by their side of the table. */
export function CommentThread({ postId, readOnly = false, teamView = true, names }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [body, setBody] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: comments = [], isLoading } = useQuery({
    queryKey: ['post-comments', postId, teamView],
    queryFn: () => listPostComments(postId, { teamView }),
    enabled: !!postId,
  });

  const authorName = ({ user_id: userId, author_name: signedAs }) => {
    if (signedAs) return signedAs;
    if (userId === user?.id) return 'You';
    return names?.get(userId) || (teamView ? 'Client' : 'The team');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!body.trim()) return;
    setSaving(true);
    try {
      await addPostComment(postId, body.trim(), teamView && isPrivate ? 'internal' : 'client');
      setBody('');
      setIsPrivate(false);
      queryClient.invalidateQueries({ queryKey: ['post-comments', postId] });
    } catch (err) {
      showToast({ title: 'Could not post the comment', description: err.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-[20px] border border-neutral-200 bg-white p-5" aria-label="Comments">
      <h2 className="font-display text-xl font-semibold">Comments</h2>
      {isLoading ? <p className="mt-3 text-sm text-neutral-500">Loading comments…</p> : comments.length ? (
        <ul className="mt-4 space-y-4">
          {comments.map((comment) => {
            const name = authorName(comment);
            return (
              <li key={comment.id} className="flex gap-3">
                <HexAvatar name={name === 'You' ? user?.user_metadata?.full_name || user?.email || 'You' : name} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 text-sm">
                    <span className="font-semibold">{name}</span>
                    <span className="text-neutral-500">{formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}</span>
                    {comment.visibility === 'internal' ? (
                      <span className="inline-flex items-center gap-1 text-neutral-500"><Lock className="h-3 w-3" aria-hidden />Team only</span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-[15px]">{comment.body}</p>
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-2 text-sm text-neutral-500">No comments yet.</p>}
      {readOnly ? null : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <Textarea aria-label="Write a comment" placeholder="Write a comment" value={body} onChange={(event) => setBody(event.target.value)} className="min-h-[84px]" rows={3} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            {teamView ? (
              <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-neutral-600">
                <input type="checkbox" className="h-4 w-4 accent-ink" checked={isPrivate} onChange={(event) => setIsPrivate(event.target.checked)} />
                Only my team sees this
              </label>
            ) : <span />}
            <Button type="submit" size="sm" variant="dark" disabled={saving || !body.trim()}>{saving ? 'Sending…' : 'Comment'}</Button>
          </div>
        </form>
      )}
    </section>
  );
}
