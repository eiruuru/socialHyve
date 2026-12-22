import { useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDocumentMeta } from '@/components/DocumentMeta';
import { HexOutlines } from '@/components/brand/HexOutlines';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getPostStage } from '@/features/posts/postStage';
import { PreviewIdentity } from '@/features/posts/previews/PreviewIdentity';
import { ReviewPost } from '@/features/review/ReviewPost';
import { PAGE_DESCRIPTIONS } from '@/lib/pageMeta';
import { invokeFunction } from '@/lib/supabaseFunctions';
import { showToast } from '@/lib/toast';

const NAME_KEY = 'socialhyve_review_name';

function readName() {
  try {
    return localStorage.getItem(NAME_KEY) || '';
  } catch {
    return '';
  }
}

function headline(posts, waiting) {
  if (!posts.length) return 'Nothing to look at right now';
  if (!waiting.length) return 'All done, thank you';
  return waiting.length === 1 ? 'One post for you to look at' : `${waiting.length} posts for you to look at`;
}

/** What a client sees from a review link: no login, one name, an answer per post. */
export default function ReviewLinkPage() {
  const { token } = useParams();
  const queryClient = useQueryClient();
  const queryKey = ['review-token', token];
  const nameRef = useRef(null);
  const [name, setName] = useState(readName);
  const [nameMissing, setNameMissing] = useState(false);
  const [busy, setBusy] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey,
    queryFn: () => invokeFunction('reviewByToken', { token }),
    enabled: !!token,
    retry: false,
    staleTime: Infinity,
  });
  useDocumentMeta({
    title: data?.client ? `Posts for ${data.client}` : 'Review posts',
    description: PAGE_DESCRIPTIONS.reviewLink,
    noIndex: true,
  });

  const posts = data?.posts || [];
  const waiting = posts.filter((post) => post.can_answer && getPostStage(post) !== 'changes');

  const answer = async (postIds, decision, comment = '') => {
    if (!name.trim()) {
      setNameMissing(true);
      nameRef.current?.focus();
      return false;
    }
    setBusy(true);
    try {
      const next = await invokeFunction('reviewByToken', { token, action: 'answer', name: name.trim(), postIds, decision, comment: comment.trim() });
      queryClient.setQueryData(queryKey, next);
      try { localStorage.setItem(NAME_KEY, name.trim()); } catch { /* private window */ }
      showToast({
        title: decision === 'changes' ? 'Sent to the team' : postIds.length === 1 ? 'Approved' : `${postIds.length} posts approved`,
        variant: 'success',
      });
      return true;
    } catch (err) {
      showToast({ title: 'That did not go through', description: err.message, variant: 'error' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-paper lg:grid lg:grid-cols-[minmax(320px,400px)_minmax(0,1fr)]">
      <header className="relative overflow-hidden bg-ink px-5 pb-7 pt-safe text-white lg:sticky lg:top-0 lg:h-dvh lg:px-9 lg:pb-10">
        <HexOutlines className="absolute -bottom-10 -right-12 hidden h-64 w-64 lg:block" />
        <div className="relative pt-5 lg:pt-10">
          <Logo variant="dark" />
          <h1 className="mt-7 text-balance font-display text-3xl font-semibold leading-tight lg:mt-16 lg:text-[2.5rem]">
            {isLoading ? 'Getting your posts…' : error ? 'This link does not work any more' : headline(posts, waiting)}
          </h1>
          {error ? (
            <p className="mt-3 max-w-prose text-white/75">{error.message} Ask the person who sent it for a new one.</p>
          ) : data ? (
            <>
              <p className="mt-3 max-w-prose whitespace-pre-wrap text-white/75">
                {data.note || (waiting.length ? `These are for ${data.client || 'you'}. Approve each one, or say what should change.` : 'The team has your answers. You can close this page.')}
              </p>
              {posts.some((post) => post.can_answer) ? (
                <div className="mt-6 max-w-sm">
                  <label htmlFor="reviewer-name" className="mb-1.5 block text-sm font-semibold">Your name</label>
                  <Input
                    id="reviewer-name"
                    ref={nameRef}
                    autoComplete="name"
                    maxLength={80}
                    value={name}
                    aria-invalid={nameMissing}
                    aria-describedby={nameMissing ? 'name-missing' : undefined}
                    onChange={(event) => { setName(event.target.value); setNameMissing(false); }}
                    className="h-12 text-base text-ink md:h-12"
                  />
                  {nameMissing ? <p id="name-missing" role="alert" className="mt-1.5 text-sm font-semibold text-honey">Add your name first, so the team knows who answered.</p> : null}
                  {waiting.length > 1 ? (
                    <Button size="lg" className="mt-3 w-full" disabled={busy} onClick={() => answer(waiting.map((post) => post.id), 'approve')}>
                      Approve all {waiting.length}
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </header>

      <main className="mx-auto w-full min-w-0 max-w-4xl space-y-8 px-4 py-6 lg:px-10 lg:py-10">
        <PreviewIdentity.Provider value={data?.client || 'Your page'}>
          {posts.map((post, index) => <ReviewPost key={post.id} post={post} number={index + 1} busy={busy} onAnswer={answer} />)}
        </PreviewIdentity.Provider>
      </main>
    </div>
  );
}
